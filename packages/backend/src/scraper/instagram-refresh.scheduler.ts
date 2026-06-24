import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Content, ContentDocument } from '../schemas/content.schema';
import { ApifyInstagramService } from './apify-instagram.service';
import { Cron } from '../utils/safe-require';

/**
 * InstagramRefreshScheduler
 *
 * Refreshes Instagram CDN URLs every 2 hours.
 * Instagram CDN URLs expire after ~6 hours — this keeps them fresh.
 */
@Injectable()
export class InstagramRefreshScheduler {
  private readonly logger = new Logger(InstagramRefreshScheduler.name);

  constructor(
    @InjectModel(Content.name) private readonly contentModel: Model<ContentDocument>,
    private readonly apify: ApifyInstagramService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Run every 2 hours to refresh Instagram CDN URLs.
   */
  @Cron('0 */2 * * *')
  async refreshInstagramUrls() {
    if (!this.apify.isConfigured) return;

    this.logger.log('Starting Instagram URL refresh...');

    try {
      // Get all unique Instagram usernames that have content
      const col = (this.contentModel as any).collection;
      const usernames = await col.distinct('sourceMetadata.instagramId', {
        source: 'instagram',
        status: 'ready',
      });

      if (!usernames.length) return;

      // Get unique usernames from content
      const contentDocs = await col.find(
        { source: 'instagram', status: 'ready' },
        { projection: { 'sourceMetadata.instagramId': 1, userId: 1 } }
      ).toArray();

      // Group by userId to know which account to fetch
      const userMap = new Map<string, string[]>();
      for (const doc of contentDocs) {
        const uid = doc.userId?.toString();
        if (!uid) continue;
        if (!userMap.has(uid)) userMap.set(uid, []);
        userMap.get(uid)!.push(doc.sourceMetadata?.instagramId);
      }

      // For each user, fetch fresh posts
      for (const [userId, instagramIds] of userMap.entries()) {
        // Find the instagram username for this user
        const userDoc = await (this.contentModel as any).db.collection('users').findOne(
          { _id: new Types.ObjectId(userId) },
          { projection: { 'instagram.username': 1 } }
        );
        const igUsername = userDoc?.instagram?.username;
        if (!igUsername) continue;

        const posts = await this.apify.fetchUserPosts(igUsername, Math.min(instagramIds.length, 20));
        let refreshed = 0;

        for (const post of posts) {
          if (!post.displayUrl) continue;
          const result = await col.updateOne(
            { 'sourceMetadata.instagramId': post.instagramId },
            { $set: { 'media.thumbnail': post.displayUrl, 'media.original.url': post.displayUrl, 'media.original.cdnUrl': post.displayUrl, updatedAt: new Date() } }
          );
          if (result.matchedCount > 0) refreshed++;
        }

        this.logger.log(`Refreshed ${refreshed} URLs for @${igUsername}`);
      }
    } catch (err: any) {
      this.logger.error(`URL refresh failed: ${err.message}`);
    }
  }
}
