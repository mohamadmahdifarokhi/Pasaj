import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

/**
 * ApifyInstagramService
 *
 * Uses Apify's Instagram Scraper actor to fetch public posts.
 * Free tier: $5 credit (~10,000 requests) — no credit card needed.
 *
 * Actor: apify/instagram-scraper
 * Docs: https://apify.com/apify/instagram-scraper
 *
 * Setup:
 *   1. Sign up at https://apify.com (free)
 *   2. Get API token from https://console.apify.com/account/integrations
 *   3. Set APIFY_TOKEN in .env
 */
@Injectable()
export class ApifyInstagramService {
  private readonly logger = new Logger(ApifyInstagramService.name);
  private readonly baseUrl = 'https://api.apify.com/v2';

  constructor(private readonly config: ConfigService) {}

  get token(): string {
    return this.config.get<string>('APIFY_TOKEN') || '';
  }

  get isConfigured(): boolean {
    return !!this.token;
  }

  /**
   * Fetch the last N posts from a public Instagram profile.
   * Returns normalized post objects ready to be saved as Content documents.
   */
  async fetchUserPosts(
    instagramUsername: string,
    maxPosts = 20,
  ): Promise<InstagramPost[]> {
    if (!this.isConfigured) {
      this.logger.warn('APIFY_TOKEN not set — cannot fetch Instagram posts');
      return [];
    }

    this.logger.log(`Fetching ${maxPosts} posts for @${instagramUsername} via Apify`);

    try {
      // Start the actor run
      const runRes = await axios.post(
        `${this.baseUrl}/acts/apify~instagram-scraper/runs`,
        {
          directUrls: [`https://www.instagram.com/${instagramUsername}/`],
          resultsType: 'posts',
          resultsLimit: maxPosts,
          addParentData: false,
        },
        {
          params: { token: this.token },
          timeout: 10000,
        },
      );

      const runId = runRes.data?.data?.id;
      if (!runId) throw new Error('No run ID returned from Apify');

      this.logger.log(`Apify run started: ${runId}`);

      // Poll for completion (max 3 minutes)
      const result = await this.pollRunUntilFinished(runId, 180);
      if (!result) return [];

      // Fetch dataset items
      const dataRes = await axios.get(
        `${this.baseUrl}/datasets/${result.defaultDatasetId}/items`,
        {
          params: { token: this.token, limit: maxPosts },
          timeout: 15000,
        },
      );

      const items: any[] = dataRes.data || [];
      this.logger.log(`Apify returned ${items.length} posts for @${instagramUsername}`);

      return items.map(item => this.normalizePost(item, instagramUsername));
    } catch (err: any) {
      this.logger.error(`Apify fetch failed for @${instagramUsername}: ${err.message}`);
      return [];
    }
  }

  private async pollRunUntilFinished(
    runId: string,
    timeoutSeconds: number,
  ): Promise<{ defaultDatasetId: string } | null> {
    const deadline = Date.now() + timeoutSeconds * 1000;
    while (Date.now() < deadline) {
      await this.sleep(5000);
      try {
        const res = await axios.get(`${this.baseUrl}/actor-runs/${runId}`, {
          params: { token: this.token },
          timeout: 5000,
        });
        const status = res.data?.data?.status;
        if (status === 'SUCCEEDED') return res.data.data;
        if (status === 'FAILED' || status === 'ABORTED') {
          this.logger.error(`Apify run ${runId} ${status}`);
          return null;
        }
        this.logger.debug(`Apify run ${runId}: ${status}`);
      } catch { /* retry */ }
    }
    this.logger.error(`Apify run ${runId} timed out`);
    return null;
  }

  private normalizePost(item: any, username: string): InstagramPost {
    return {
      instagramId: item.id || item.shortCode,
      shortCode: item.shortCode,
      type: item.type === 'Video' ? 'video' : 'image',
      url: item.url || `https://www.instagram.com/p/${item.shortCode}/`,
      displayUrl: item.displayUrl || item.thumbnailUrl || '',
      videoUrl: item.videoUrl,
      caption: item.caption || '',
      timestamp: item.timestamp ? new Date(item.timestamp) : new Date(),
      likesCount: item.likesCount || 0,
      commentsCount: item.commentsCount || 0,
      username,
      // For carousel posts
      sidecarImages: item.images?.map((img: any) => img.src || img.displayUrl) || [],
    };
  }

  private sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export interface InstagramPost {
  instagramId: string;
  shortCode: string;
  type: 'image' | 'video';
  url: string;
  displayUrl: string;
  videoUrl?: string;
  caption: string;
  timestamp: Date;
  likesCount: number;
  commentsCount: number;
  username: string;
  sidecarImages: string[];
}
