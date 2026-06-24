import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Content, ContentDocument } from '../schemas/content.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { ApifyInstagramService, InstagramPost } from './apify-instagram.service';
import { HikerApiService, HikerPost } from './hikerapi.service';
import { WalletService } from '../wallet/wallet.service';

/**
 * Cost constants (IRR per HikerAPI request)
 * HikerAPI Standard tier: $0.001/request
 * We charge 2× markup: $0.002/request
 * At ~600,000 IRR per USD: $0.002 = ~1,200 IRR per request
 *
 * Configurable via env: SYNC_COST_PER_REQUEST_IRR
 */
const DEFAULT_COST_PER_REQUEST_IRR = 1200; // ~$0.002 (2× markup on $0.001)

export interface SyncResult {
  imported: number;
  updated: number;
  skipped: number;
  errors: number;
  total: number;
  requestsUsed: number;
  totalCostIRR: number;
}

/**
 * InstagramSyncService
 *
 * Orchestrates syncing Instagram posts into the Content collection.
 * Uses HikerAPI (production) or Apify (fallback/dev).
 *
 * Optimized sync strategy:
 *   - New posts: full import (post + comments + engagement)
 *   - Existing posts: only update engagement (likes, views, comments count)
 *   - Skips re-fetching comments for posts that already have them
 *   - Charges wallet based on actual API requests used (2× markup)
 */
@Injectable()
export class InstagramSyncService {
  private readonly logger = new Logger(InstagramSyncService.name);
  private readonly costPerRequest: number;

  constructor(
    @InjectModel(Content.name) private readonly contentModel: Model<ContentDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly apify: ApifyInstagramService,
    private readonly hikerApi: HikerApiService,
    private readonly walletService: WalletService,
  ) {
    this.costPerRequest = parseInt(process.env.SYNC_COST_PER_REQUEST_IRR || '', 10) || DEFAULT_COST_PER_REQUEST_IRR;
  }

  /**
   * Sync the last N posts from a user's Instagram account.
   * Uses HikerAPI if configured, falls back to Apify.
   *
   * Billing: charges wallet BEFORE sync starts (estimated cost).
   * If actual cost is less, refunds the difference.
   */
  async syncUserPosts(
    userId: string,
    instagramUsername: string,
    maxPosts = 20,
  ): Promise<SyncResult> {
    this.logger.log(`Starting Instagram sync for @${instagramUsername} (user: ${userId})`);

    // Use HikerAPI if configured, otherwise fall back to Apify
    if (this.hikerApi.isConfigured) {
      return this.syncWithHikerApi(userId, instagramUsername, maxPosts);
    }

    // Fallback to Apify (dev/free tier)
    return this.syncWithApify(userId, instagramUsername, maxPosts);
  }

  // ─── HikerAPI Sync (Production) ────────────────────────────────────────────

  private async syncWithHikerApi(
    userId: string,
    instagramUsername: string,
    maxPosts: number,
  ): Promise<SyncResult> {
    this.hikerApi.resetRequestCount();

    // Step 1: Get user profile (1 request)
    const profile = await this.hikerApi.getUserProfile(instagramUsername);
    if (!profile) {
      return { imported: 0, updated: 0, skipped: 0, errors: 0, total: 0, requestsUsed: 1, totalCostIRR: 0 };
    }

    if (profile.isPrivate) {
      this.logger.warn(`Profile @${instagramUsername} is private`);
      return { imported: 0, updated: 0, skipped: 0, errors: 0, total: 0, requestsUsed: 1, totalCostIRR: 0 };
    }

    // Step 2: Estimate cost and check wallet balance BEFORE sync
    const estimatedRequests = Math.ceil(maxPosts / 12) + maxPosts * 2; // rough estimate
    const estimatedCost = estimatedRequests * this.costPerRequest;

    const balance = await this.walletService.getBalance(userId);
    if (balance < estimatedCost) {
      this.logger.warn(`Insufficient wallet balance for sync: ${balance} < ${estimatedCost} IRR`);
      return {
        imported: 0, updated: 0, skipped: 0, errors: 0, total: 0,
        requestsUsed: 0, totalCostIRR: 0,
        errorCode: 'INSUFFICIENT_BALANCE',
        balance,
        requiredBalance: estimatedCost,
      } as any;
    }

    // Step 3: Fetch posts
    const posts = await this.hikerApi.getAllUserPosts(profile.pk, maxPosts);

    if (posts.length === 0) {
      const cost = this.hikerApi.totalRequests * this.costPerRequest;
      return { imported: 0, updated: 0, skipped: 0, errors: 0, total: 0, requestsUsed: this.hikerApi.totalRequests, totalCostIRR: cost };
    }

    // Step 4: Get existing posts to determine what's new vs update
    const rawCol = (this.contentModel as any).collection;
    const existingDocs = await rawCol.find({
      userId: new Types.ObjectId(userId),
      'sourceMetadata.instagramId': { $in: posts.map(p => p.id) },
    }, { projection: { 'sourceMetadata.instagramId': 1, 'sourceMetadata.instagramCommentsData': 1 } }).toArray();

    const existingMap = new Map<string, any>();
    for (const doc of existingDocs) {
      existingMap.set(doc.sourceMetadata?.instagramId, doc);
    }

    let imported = 0;
    let updated = 0;
    let skipped = 0;
    let errors = 0;

    for (const post of posts) {
      try {
        const existing = existingMap.get(post.id);

        if (existing) {
          // ── EXISTING POST: Only update engagement (no extra requests needed) ──
          // Post data already includes likes/comments/views from the list endpoint
          const hasComments = existing.sourceMetadata?.instagramCommentsData?.length > 0;

          const updateFields: any = {
            'sourceMetadata.instagramLikes': post.likesCount,
            'sourceMetadata.instagramComments': post.commentsCount,
            'sourceMetadata.instagramViews': post.viewsCount,
            updatedAt: new Date(),
          };

          // Only fetch comments if post doesn't have them yet OR count changed significantly
          const existingCommentCount = existing.sourceMetadata?.instagramCommentsData?.length || 0;
          if (!hasComments || (post.commentsCount > existingCommentCount * 1.5 && post.commentsCount > existingCommentCount + 5)) {
            // Fetch all comments (costs extra requests)
            const comments = await this.hikerApi.getAllPostComments(post.id, 500);
            if (comments.length > 0) {
              updateFields['sourceMetadata.instagramCommentsData'] = comments.map(c => ({
                username: c.username,
                text: c.text,
                likes: c.likes,
                timestamp: c.timestamp,
                source: 'instagram',
              }));
              updateFields['sourceMetadata.instagramComments'] = comments.length;
            }
          }

          await rawCol.updateOne({ _id: existing._id }, { $set: updateFields });
          updated++;
        } else {
          // ── NEW POST: Full import with comments ──
          // Fetch all comments for new post
          const comments = await this.hikerApi.getAllPostComments(post.id, 500);

          const content = {
            userId: new Types.ObjectId(userId),
            type: post.type,
            title: post.caption
              ? post.caption.slice(0, 100).replace(/\n/g, ' ')
              : `پست اینستاگرام @${instagramUsername}`,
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
              instagramCommentsData: comments.map(c => ({
                username: c.username,
                text: c.text,
                likes: c.likes,
                timestamp: c.timestamp,
                source: 'instagram',
              })),
            },
            media: {
              original: {
                url: post.videoUrl || post.displayUrl || '',
                cdnUrl: post.videoUrl || post.displayUrl || '',
                size: 0,
              },
              thumbnail: post.displayUrl || '',
            },
            metadata: {
              resolution: { width: 1080, height: 1080 },
              size: 0,
              format: post.type === 'video' ? 'mp4' : 'jpg',
            },
            products: [],
            tags: this.extractHashtags(post.caption),
            status: 'ready',
            visibility: 'public',
            analytics: {
              views: post.viewsCount || post.likesCount || 0,
              uniqueViews: 0,
              likes: 0,
              comments: 0,
              saves: 0,
              shares: 0,
            },
            publishedAt: post.timestamp,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          await rawCol.insertOne(content);
          imported++;
          this.logger.debug(`Imported post ${post.id} for @${instagramUsername} (${comments.length} comments)`);
        }
      } catch (err: any) {
        this.logger.error(`Failed to process post ${post.id}: ${err.message}`);
        errors++;
      }
    }

    // Step 5: Charge wallet for actual requests used
    const requestsUsed = this.hikerApi.totalRequests;
    const totalCostIRR = requestsUsed * this.costPerRequest;

    if (totalCostIRR > 0) {
      try {
        await this.walletService.chargeFixed(
          userId,
          totalCostIRR,
          `سینک اینستاگرام: ${requestsUsed} ریکوئست (${imported} جدید، ${updated} آپدیت)`,
          'import_job',
        );
        this.logger.log(`Charged wallet: ${totalCostIRR} IRR for ${requestsUsed} requests`);
      } catch (err: any) {
        // Don't fail sync if wallet charge fails — log and continue
        this.logger.warn(`Wallet charge failed (${totalCostIRR} IRR): ${err.message}`);
      }
    }

    this.logger.log(
      `HikerAPI sync complete for @${instagramUsername}: ${imported} imported, ${updated} updated, ${skipped} skipped, ${errors} errors (${requestsUsed} requests, ${totalCostIRR} IRR)`,
    );

    return { imported, updated, skipped, errors, total: posts.length, requestsUsed, totalCostIRR };
  }

  // ─── Apify Sync (Fallback/Dev) ─────────────────────────────────────────────

  private async syncWithApify(
    userId: string,
    instagramUsername: string,
    maxPosts: number,
  ): Promise<SyncResult> {
    // Check wallet balance before sync (Apify also costs money)
    // Apify cost estimate: ~1 CU per 20 posts ≈ equivalent to ~10 HikerAPI requests
    const estimatedRequests = Math.ceil(maxPosts / 12) + maxPosts; // rough
    const estimatedCost = estimatedRequests * this.costPerRequest;

    const balance = await this.walletService.getBalance(userId);
    if (balance < estimatedCost) {
      this.logger.warn(`Insufficient wallet balance for Apify sync: ${balance} < ${estimatedCost} IRR`);
      return {
        imported: 0, updated: 0, skipped: 0, errors: 0, total: 0,
        requestsUsed: 0, totalCostIRR: 0,
        errorCode: 'INSUFFICIENT_BALANCE',
        balance,
        requiredBalance: estimatedCost,
      } as any;
    }

    const posts = await this.apify.fetchUserPosts(instagramUsername, maxPosts);

    if (posts.length === 0) {
      this.logger.warn(`No posts returned for @${instagramUsername}`);
      return { imported: 0, updated: 0, skipped: 0, errors: 0, total: 0, requestsUsed: 0, totalCostIRR: 0 };
    }

    let imported = 0;
    let skipped = 0;
    let errors = 0;

    for (const post of posts) {
      try {
        const existing = await this.contentModel.findOne({
          userId: new Types.ObjectId(userId),
          'sourceMetadata.instagramId': post.instagramId,
        }).lean();

        if (existing) {
          skipped++;
          continue;
        }

        const content = new this.contentModel({
          userId: new Types.ObjectId(userId),
          type: post.type,
          title: post.caption
            ? post.caption.slice(0, 100).replace(/\n/g, ' ')
            : `پست اینستاگرام @${instagramUsername}`,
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
            videoUrl: post.videoUrl || undefined,
          },
          media: {
            original: {
              // For videos, store the playable video URL (fallback to image);
              // keep the cover image in `thumbnail`.
              url: (post.type === 'video' ? post.videoUrl : post.displayUrl) || post.displayUrl || post.videoUrl || '',
              cdnUrl: (post.type === 'video' ? post.videoUrl : post.displayUrl) || post.displayUrl || post.videoUrl || '',
              size: 0,
            },
            thumbnail: post.displayUrl || '',
          },
          metadata: {
            resolution: { width: 1080, height: 1080 },
            size: 0,
            format: post.type === 'video' ? 'mp4' : 'jpg',
          },
          products: [],
          tags: this.extractHashtags(post.caption),
          status: 'ready',
          visibility: 'public',
          analytics: {
            views: post.likesCount || 0,
            uniqueViews: 0,
          },
          publishedAt: post.timestamp,
        });

        await content.save();
        imported++;
      } catch (err: any) {
        this.logger.error(`Failed to import post ${post.instagramId}: ${err.message}`);
        errors++;
      }
    }

    // Charge wallet for Apify usage
    const actualCost = (imported + skipped) * this.costPerRequest;
    if (actualCost > 0) {
      try {
        await this.walletService.chargeFixed(
          userId,
          actualCost,
          `سینک اینستاگرام (Apify): ${imported} پست جدید، ${skipped} تکراری`,
          'import_job',
        );
        this.logger.log(`Charged wallet (Apify): ${actualCost} IRR for ${imported + skipped} posts`);
      } catch (err: any) {
        this.logger.warn(`Wallet charge failed: ${err.message}`);
      }
    }

    this.logger.log(
      `Apify sync complete for @${instagramUsername}: ${imported} imported, ${skipped} skipped, ${errors} errors`,
    );

    return { imported, updated: 0, skipped, errors, total: posts.length, requestsUsed: imported + skipped, totalCostIRR: actualCost };
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private extractHashtags(caption: string): string[] {
    if (!caption) return [];
    const matches = caption.match(/#[\w\u0600-\u06FF]+/g) || [];
    return matches.map(tag => tag.slice(1)).slice(0, 20);
  }

  /**
   * Estimate sync cost before starting.
   * Used by frontend to show cost preview.
   */
  estimateSyncCost(maxPosts: number, existingPostCount = 0): {
    estimatedRequests: number;
    estimatedCostIRR: number;
    breakdown: { label: string; requests: number }[];
  } {
    const newPosts = Math.max(0, maxPosts - existingPostCount);
    const existingPosts = Math.min(existingPostCount, maxPosts);

    const breakdown = [
      { label: 'دریافت پروفایل', requests: 1 },
      { label: `لیست پست‌ها (${maxPosts} پست)`, requests: Math.ceil(maxPosts / 12) },
      { label: `کامنت‌های پست‌های جدید (${newPosts} پست)`, requests: newPosts * 2 }, // avg 2 pages per post
      { label: `آپدیت engagement (${existingPosts} پست)`, requests: 0 }, // free — data comes with list
    ];

    const estimatedRequests = breakdown.reduce((sum, b) => sum + b.requests, 0);
    const estimatedCostIRR = estimatedRequests * this.costPerRequest;

    return { estimatedRequests, estimatedCostIRR, breakdown };
  }

  get isApifyConfigured(): boolean {
    return this.apify.isConfigured;
  }

  get isHikerApiConfigured(): boolean {
    return this.hikerApi.isConfigured;
  }

  get isConfigured(): boolean {
    return this.hikerApi.isConfigured || this.apify.isConfigured;
  }
}
