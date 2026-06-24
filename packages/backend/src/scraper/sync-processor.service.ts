import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Content, ContentDocument } from '../schemas/content.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { SyncJob, SyncJobDocument } from './sync-job.schema';
import { ApifyInstagramService } from './apify-instagram.service';
import { HikerApiService } from './hikerapi.service';
import { WalletService } from '../wallet/wallet.service';
import { RabbitMQService, QUEUES } from '../queue/rabbitmq.service';
import { MediaDownloadService } from '../storage/media-download.service';

/**
 * SyncProcessorService
 *
 * Processes Instagram sync jobs from the queue in the background.
 * Updates job progress in real-time so frontend can poll.
 *
 * Optimized strategy:
 *   - New posts: full import (post + all comments)
 *   - Existing posts: only update engagement (free — data comes with list)
 *   - Charges wallet per-request with 2× markup
 */
const DEFAULT_COST_PER_REQUEST_IRR = 1200;

@Injectable()
export class SyncProcessorService implements OnModuleInit {
  private readonly logger = new Logger(SyncProcessorService.name);
  private readonly costPerRequest: number;

  constructor(
    @InjectModel(Content.name) private readonly contentModel: Model<ContentDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(SyncJob.name) private readonly syncJobModel: Model<SyncJobDocument>,
    private readonly apify: ApifyInstagramService,
    private readonly hikerApi: HikerApiService,
    private readonly walletService: WalletService,
    private readonly rabbitMQ: RabbitMQService,
    private readonly mediaDownload: MediaDownloadService,
  ) {
    this.costPerRequest = parseInt(process.env.SYNC_COST_PER_REQUEST_IRR || '', 10) || DEFAULT_COST_PER_REQUEST_IRR;
  }

  async onModuleInit() {
    // Subscribe to sync queue
    await this.rabbitMQ.subscribe(QUEUES.INSTAGRAM_SYNC, async (msg) => {
      await this.processJob(msg.jobId);
    });
    this.logger.log('SyncProcessorService subscribed to instagram.sync queue');
  }

  /**
   * Process a sync job by ID.
   */
  async processJob(jobId: string): Promise<void> {
    const rawCol = (this.syncJobModel as any).collection;
    const job = await rawCol.findOne({ _id: new Types.ObjectId(jobId) });

    if (!job) {
      this.logger.error(`Sync job ${jobId} not found`);
      return;
    }

    if (job.status !== 'queued') {
      this.logger.warn(`Sync job ${jobId} is not queued (status: ${job.status})`);
      return;
    }

    const userId = job.userId.toString();
    const igUsername = job.instagramUsername;
    const maxPosts = job.maxPosts || 20;

    // Mark as running
    await rawCol.updateOne({ _id: job._id }, {
      $set: { status: 'running', startedAt: new Date(), updatedAt: new Date() },
    });

    this.logger.log(`Processing sync job ${jobId} for @${igUsername}`);

    try {
      if (this.hikerApi.isConfigured) {
        await this.processWithHikerApi(job._id, userId, igUsername, maxPosts);
      } else {
        await this.processWithApify(job._id, userId, igUsername, maxPosts);
      }

      // After a successful sync, download all Instagram media to local storage
      // so the app never depends on ephemeral/expiring Instagram CDN URLs.
      // Runs in the background — failures here must not fail the sync job.
      this.downloadMediaInBackground(userId);
    } catch (err: any) {
      this.logger.error(`Sync job ${jobId} failed: ${err.message}`);
      await rawCol.updateOne({ _id: job._id }, {
        $set: { status: 'failed', errorMessage: err.message, completedAt: new Date(), updatedAt: new Date() },
      });
    }
  }

  /**
   * Download a user's Instagram media to local storage in the background.
   * Rewrites DB media URLs to permanent /api/uploads/... paths.
   */
  private downloadMediaInBackground(userId: string): void {
    // Fire-and-forget — don't block the sync job completion.
    void this.mediaDownload
      .downloadAllForUser(userId)
      .then((r) => {
        this.logger.log(
          `Media localization for user ${userId}: ${r.downloaded} downloaded, ${r.skipped} skipped, ${r.failed} failed`,
        );
      })
      .catch((e) => {
        this.logger.warn(`Media localization failed for user ${userId}: ${e?.message}`);
      });
  }

  // ─── HikerAPI Processing ────────────────────────────────────────────────────

  private async processWithHikerApi(
    jobId: Types.ObjectId,
    userId: string,
    igUsername: string,
    maxPosts: number,
  ): Promise<void> {
    const rawCol = (this.syncJobModel as any).collection;
    const contentCol = (this.contentModel as any).collection;
    this.hikerApi.resetRequestCount();

    // Step 1: Get profile
    const profile = await this.hikerApi.getUserProfile(igUsername);
    if (!profile) {
      await rawCol.updateOne({ _id: jobId }, {
        $set: { status: 'failed', errorMessage: 'پروفایل یافت نشد', completedAt: new Date() },
      });
      return;
    }

    if (profile.isPrivate) {
      await rawCol.updateOne({ _id: jobId }, {
        $set: { status: 'failed', errorMessage: 'پروفایل خصوصی است', completedAt: new Date() },
      });
      return;
    }

    // Step 2: Fetch posts
    await this.updateJobProgress(jobId, { provider: 'hikerapi' });
    const posts = await this.hikerApi.getAllUserPosts(profile.pk, maxPosts);

    if (posts.length === 0) {
      await rawCol.updateOne({ _id: jobId }, {
        $set: { status: 'completed', totalPosts: 0, completedAt: new Date(), requestsUsed: this.hikerApi.totalRequests },
      });
      return;
    }

    await this.updateJobProgress(jobId, { totalPosts: posts.length });

    // Step 3: Get existing posts
    const existingDocs = await contentCol.find({
      userId: new Types.ObjectId(userId),
      'sourceMetadata.instagramId': { $in: posts.map(p => p.id) },
    }, { projection: { 'sourceMetadata.instagramId': 1, 'sourceMetadata.instagramCommentsData': 1, 'userEdited': 1 } }).toArray();

    const existingMap = new Map<string, any>();
    for (const doc of existingDocs) {
      existingMap.set(doc.sourceMetadata?.instagramId, doc);
    }

    // Step 4: Process each post
    let imported = 0, updated = 0, skipped = 0, errors = 0;

    for (let i = 0; i < posts.length; i++) {
      const post = posts[i];
      const requestsBefore = this.hikerApi.totalRequests;

      try {
        const existing = existingMap.get(post.id);
        const postTitle = (post.caption || '').slice(0, 50) || `پست ${i + 1}`;

        if (existing) {
          // Update engagement only (no extra requests — data comes with list)
          const hasComments = existing.sourceMetadata?.instagramCommentsData?.length > 0;
          const userEdited = existing.userEdited || {};
          const updateFields: any = {
            'sourceMetadata.instagramLikes': post.likesCount,
            'sourceMetadata.instagramComments': post.commentsCount,
            'sourceMetadata.instagramViews': post.viewsCount,
            updatedAt: new Date(),
          };

          // Only update title/description if user hasn't manually edited them
          if (!userEdited.title && post.caption) {
            updateFields.title = post.caption.slice(0, 100).replace(/\n/g, ' ');
          }
          if (!userEdited.description && post.caption) {
            updateFields.description = post.caption;
            updateFields.caption = post.caption;
          }

          // Fetch comments only if needed
          const existingCommentCount = existing.sourceMetadata?.instagramCommentsData?.length || 0;
          if (!hasComments || (post.commentsCount > existingCommentCount * 1.5 && post.commentsCount > existingCommentCount + 5)) {
            const comments = await this.hikerApi.getAllPostComments(post.id, 500);
            if (comments.length > 0) {
              updateFields['sourceMetadata.instagramCommentsData'] = comments.map(c => ({
                username: c.username, text: c.text, likes: c.likes, timestamp: c.timestamp, source: 'instagram',
              }));
              updateFields['sourceMetadata.instagramComments'] = comments.length;
            }
          }

          await contentCol.updateOne({ _id: existing._id }, { $set: updateFields });
          updated++;

          const requestsUsed = this.hikerApi.totalRequests - requestsBefore;
          const cost = requestsUsed * this.costPerRequest;
          await this.addProgressEntry(jobId, post.id, postTitle, 'updated', cost, requestsUsed);
        } else {
          // Full import with comments
          const comments = await this.hikerApi.getAllPostComments(post.id, 500);

          const content = {
            userId: new Types.ObjectId(userId),
            type: post.type,
            title: post.caption ? post.caption.slice(0, 100).replace(/\n/g, ' ') : `پست اینستاگرام @${igUsername}`,
            description: post.caption || '',
            caption: post.caption || '',
            source: 'instagram',
            sourceMetadata: {
              instagramUrl: post.url,
              instagramId: post.id,
              originalCaption: post.caption,
              originalDate: post.timestamp,
              instagramLikes: post.likesCount,
              instagramComments: comments.length || post.commentsCount,
              instagramViews: post.viewsCount,
              instagramSaves: 0,
              videoUrl: post.videoUrl || undefined,
              instagramCommentsData: comments.map(c => ({
                username: c.username, text: c.text, likes: c.likes, timestamp: c.timestamp, source: 'instagram',
              })),
            },
            media: {
              original: { url: post.videoUrl || post.displayUrl || '', cdnUrl: post.videoUrl || post.displayUrl || '', size: 0 },
              thumbnail: post.displayUrl || '',
            },
            metadata: { resolution: { width: 1080, height: 1080 }, size: 0, format: post.type === 'video' ? 'mp4' : 'jpg' },
            products: [],
            tags: this.extractHashtags(post.caption),
            status: 'ready',
            visibility: 'public',
            analytics: { views: post.viewsCount || post.likesCount || 0, uniqueViews: 0, likes: 0, comments: 0, saves: 0, shares: 0 },
            publishedAt: post.timestamp,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          await contentCol.insertOne(content);
          imported++;

          const requestsUsed = this.hikerApi.totalRequests - requestsBefore;
          const cost = requestsUsed * this.costPerRequest;
          await this.addProgressEntry(jobId, post.id, postTitle, 'imported', cost, requestsUsed);
        }
      } catch (err: any) {
        errors++;
        const requestsUsed = this.hikerApi.totalRequests - requestsBefore;
        const cost = requestsUsed * this.costPerRequest;
        await this.addProgressEntry(jobId, post.id, (post.caption || '').slice(0, 50), 'error', cost, requestsUsed);
        this.logger.warn(`Error processing post ${post.id}: ${err.message}`);
      }

      // Update overall progress
      await this.updateJobProgress(jobId, {
        processedPosts: i + 1,
        importedPosts: imported,
        updatedPosts: updated,
        skippedPosts: skipped,
        errorPosts: errors,
        requestsUsed: this.hikerApi.totalRequests,
        totalCostIRR: this.hikerApi.totalRequests * this.costPerRequest,
      });
    }

    // Step 5: Charge wallet
    const totalRequests = this.hikerApi.totalRequests;
    const totalCost = totalRequests * this.costPerRequest;
    if (totalCost > 0) {
      try {
        await this.walletService.chargeFixed(userId, totalCost, `سینک اینستاگرام: ${totalRequests} ریکوئست (${imported} جدید، ${updated} آپدیت)`, 'import_job');
      } catch (err: any) {
        this.logger.warn(`Wallet charge failed: ${err.message}`);
      }
    }

    // Mark completed
    await rawCol.updateOne({ _id: jobId }, {
      $set: {
        status: 'completed',
        completedAt: new Date(),
        updatedAt: new Date(),
        importedPosts: imported,
        updatedPosts: updated,
        skippedPosts: skipped,
        errorPosts: errors,
        requestsUsed: totalRequests,
        totalCostIRR: totalCost,
      },
    });

    this.logger.log(`Sync job ${jobId} completed: ${imported} imported, ${updated} updated (${totalRequests} requests, ${totalCost} IRR)`);
  }

  // ─── Apify Processing ───────────────────────────────────────────────────────

  private async processWithApify(
    jobId: Types.ObjectId,
    userId: string,
    igUsername: string,
    maxPosts: number,
  ): Promise<void> {
    const rawCol = (this.syncJobModel as any).collection;
    const contentCol = (this.contentModel as any).collection;

    await this.updateJobProgress(jobId, { provider: 'apify' });

    const posts = await this.apify.fetchUserPosts(igUsername, maxPosts);

    if (posts.length === 0) {
      await rawCol.updateOne({ _id: jobId }, {
        $set: { status: 'failed', errorMessage: 'پروفایل خصوصی است یا پستی ندارد', completedAt: new Date() },
      });
      return;
    }

    await this.updateJobProgress(jobId, { totalPosts: posts.length });

    let imported = 0, updated = 0, skipped = 0, errors = 0;

    for (let i = 0; i < posts.length; i++) {
      const post = posts[i];
      const postTitle = (post.caption || '').slice(0, 50) || `پست ${i + 1}`;

      try {
        const existing = await contentCol.findOne({
          userId: new Types.ObjectId(userId),
          'sourceMetadata.instagramId': post.instagramId,
        });

        if (existing) {
          // Backfill a missing playable video URL on already-imported videos.
          if (post.type === 'video' && post.videoUrl && !existing.sourceMetadata?.videoUrl) {
            await contentCol.updateOne(
              { _id: existing._id },
              {
                $set: {
                  'sourceMetadata.videoUrl': post.videoUrl,
                  'media.original.url': post.videoUrl,
                  'media.original.cdnUrl': post.videoUrl,
                  updatedAt: new Date(),
                },
              },
            );
            updated++;
            await this.addProgressEntry(jobId, post.instagramId, postTitle, 'updated', 0, 0);
          } else {
            skipped++;
            await this.addProgressEntry(jobId, post.instagramId, postTitle, 'skipped', 0, 0);
          }
        } else {
          const content = {
            userId: new Types.ObjectId(userId),
            type: post.type,
            title: post.caption ? post.caption.slice(0, 100).replace(/\n/g, ' ') : `پست اینستاگرام @${igUsername}`,
            description: post.caption || '',
            caption: post.caption || '',
            source: 'instagram',
            sourceMetadata: {
              instagramUrl: post.url,
              instagramId: post.instagramId,
              originalCaption: post.caption,
              originalDate: post.timestamp,
              instagramLikes: post.likesCount,
              instagramComments: post.commentsCount,
              instagramViews: 0,
              // Persist the playable video URL so the player has a real source.
              videoUrl: post.videoUrl || undefined,
            },
            media: {
              // For videos the original must be the playable file, NOT the
              // thumbnail. Fall back to displayUrl only when no video exists.
              original: {
                url: (post.type === 'video' ? post.videoUrl : post.displayUrl) || post.displayUrl || post.videoUrl || '',
                cdnUrl: (post.type === 'video' ? post.videoUrl : post.displayUrl) || post.displayUrl || post.videoUrl || '',
                size: 0,
              },
              thumbnail: post.displayUrl || '',
            },
            metadata: { resolution: { width: 1080, height: 1080 }, size: 0, format: post.type === 'video' ? 'mp4' : 'jpg' },
            products: [],
            tags: this.extractHashtags(post.caption),
            status: 'ready',
            visibility: 'public',
            analytics: { views: post.likesCount || 0, uniqueViews: 0, likes: 0, comments: 0, saves: 0, shares: 0 },
            publishedAt: post.timestamp,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          await contentCol.insertOne(content);
          imported++;
          const cost = this.costPerRequest;
          await this.addProgressEntry(jobId, post.instagramId, postTitle, 'imported', cost, 1);
        }
      } catch (err: any) {
        errors++;
        await this.addProgressEntry(jobId, post.instagramId, postTitle, 'error', 0, 0);
      }

      await this.updateJobProgress(jobId, {
        processedPosts: i + 1,
        importedPosts: imported,
        updatedPosts: updated,
        skippedPosts: skipped,
        errorPosts: errors,
      });
    }

    // Charge wallet — only for actually imported posts (not skipped)
    const totalCost = imported * this.costPerRequest;
    if (totalCost > 0) {
      try {
        await this.walletService.chargeFixed(userId, totalCost, `سینک اینستاگرام (Apify): ${imported} پست جدید`, 'import_job');
      } catch (err: any) {
        this.logger.warn(`Wallet charge failed: ${err.message}`);
      }
    }

    await rawCol.updateOne({ _id: jobId }, {
      $set: {
        status: 'completed', completedAt: new Date(), updatedAt: new Date(),
        importedPosts: imported, updatedPosts: updated, skippedPosts: skipped, errorPosts: errors,
        requestsUsed: imported + skipped, totalCostIRR: totalCost,
      },
    });
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private async updateJobProgress(jobId: Types.ObjectId, fields: Record<string, any>): Promise<void> {
    const rawCol = (this.syncJobModel as any).collection;
    await rawCol.updateOne({ _id: jobId }, { $set: { ...fields, updatedAt: new Date() } });
  }

  private async addProgressEntry(
    jobId: Types.ObjectId,
    postId: string,
    title: string,
    action: string,
    cost: number,
    requests: number,
  ): Promise<void> {
    const rawCol = (this.syncJobModel as any).collection;
    await rawCol.updateOne({ _id: jobId }, {
      $push: { progressLog: { postId, title: title.slice(0, 60), action, cost, requests, timestamp: new Date() } },
    });
  }

  private extractHashtags(caption: string): string[] {
    if (!caption) return [];
    const matches = caption.match(/#[\w\u0600-\u06FF]+/g) || [];
    return matches.map(tag => tag.slice(1)).slice(0, 20);
  }
}
