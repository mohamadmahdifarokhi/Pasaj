import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';

/**
 * HikerApiService
 *
 * Production Instagram data provider using HikerAPI.
 * Pay-per-request, no monthly fees, no rate limits.
 *
 * Pricing (Standard tier @ $100 deposit):
 *   - $0.001 per request
 *   - We charge users 2× = $0.002 per request equivalent in IRR
 *
 * Endpoints used:
 *   - /v1/user/by/username — profile info (1 req)
 *   - /v1/user/medias — posts list, 12 per page (1 req/page)
 *   - /v1/media/by/id — single post details (1 req)
 *   - /v1/media/comments — comments, ~20 per page (1 req/page)
 *   - /v1/media/likers — likers list (1 req)
 *
 * Setup:
 *   1. Register at https://hikerapi.com/registration
 *   2. Top up balance ($100 for Standard tier)
 *   3. Set HIKERAPI_KEY in .env
 */
@Injectable()
export class HikerApiService {
  private readonly logger = new Logger(HikerApiService.name);
  private readonly client: AxiosInstance;
  private requestCount = 0;

  constructor(private readonly config: ConfigService) {
    this.client = axios.create({
      baseURL: 'https://api.hikerapi.com',
      timeout: 30000,
      headers: {
        'x-access-key': this.apiKey,
      },
    });
  }

  get apiKey(): string {
    return this.config.get<string>('HIKERAPI_KEY') || '';
  }

  get isConfigured(): boolean {
    return !!this.apiKey;
  }

  /** Track request count for billing */
  get totalRequests(): number {
    return this.requestCount;
  }

  resetRequestCount(): void {
    this.requestCount = 0;
  }

  // ─── Profile ────────────────────────────────────────────────────────────────

  /**
   * Get user profile by username.
   * Cost: 1 request
   */
  async getUserProfile(username: string): Promise<HikerUserProfile | null> {
    try {
      const res = await this.request('/v1/user/by/username', { username });
      return {
        pk: res.pk || res.id,
        username: res.username,
        fullName: res.full_name || '',
        biography: res.biography || '',
        followerCount: res.follower_count || 0,
        followingCount: res.following_count || 0,
        mediaCount: res.media_count || 0,
        isPrivate: res.is_private || false,
        profilePicUrl: res.profile_pic_url_hd || res.profile_pic_url || '',
        isVerified: res.is_verified || false,
      };
    } catch (err: any) {
      this.logger.error(`Failed to get profile for @${username}: ${err.message}`);
      return null;
    }
  }

  // ─── Posts ──────────────────────────────────────────────────────────────────

  /**
   * Get user's media posts (paginated, 12 per page).
   * Cost: 1 request per page
   */
  async getUserPosts(
    userId: string,
    amount = 12,
    endCursor?: string,
  ): Promise<{ posts: HikerPost[]; nextCursor?: string; hasMore: boolean }> {
    try {
      const params: any = { user_id: userId, amount: Math.min(amount, 50) };
      if (endCursor) params.end_cursor = endCursor;

      const res = await this.request('/v1/user/medias/chunk', params);

      const items = Array.isArray(res) ? res : (res?.items || res?.medias || []);
      const posts: HikerPost[] = items.map((item: any) => this.normalizePost(item));

      return {
        posts,
        nextCursor: res?.next_max_id || res?.end_cursor || undefined,
        hasMore: !!(res?.next_max_id || res?.end_cursor || res?.more_available),
      };
    } catch (err: any) {
      this.logger.error(`Failed to get posts for user ${userId}: ${err.message}`);
      return { posts: [], hasMore: false };
    }
  }

  /**
   * Get all posts up to maxPosts (handles pagination automatically).
   * Cost: ceil(maxPosts / 12) requests
   */
  async getAllUserPosts(userId: string, maxPosts = 20): Promise<HikerPost[]> {
    const allPosts: HikerPost[] = [];
    let cursor: string | undefined;
    let hasMore = true;

    while (hasMore && allPosts.length < maxPosts) {
      const remaining = maxPosts - allPosts.length;
      const { posts, nextCursor, hasMore: more } = await this.getUserPosts(
        userId,
        Math.min(remaining, 50),
        cursor,
      );

      allPosts.push(...posts);
      cursor = nextCursor;
      hasMore = more && !!cursor;

      // Safety: avoid infinite loops
      if (posts.length === 0) break;
    }

    return allPosts.slice(0, maxPosts);
  }

  // ─── Single Post ────────────────────────────────────────────────────────────

  /**
   * Get single post details by media ID or shortcode.
   * Cost: 1 request
   */
  async getPostById(mediaId: string): Promise<HikerPost | null> {
    try {
      const res = await this.request('/v1/media/by/id', { id: mediaId });
      return this.normalizePost(res);
    } catch (err: any) {
      this.logger.error(`Failed to get post ${mediaId}: ${err.message}`);
      return null;
    }
  }

  // ─── Comments ───────────────────────────────────────────────────────────────

  /**
   * Get comments for a post (paginated, ~20 per page).
   * Cost: 1 request per page
   */
  async getPostComments(
    mediaId: string,
    endCursor?: string,
  ): Promise<{ comments: HikerComment[]; nextCursor?: string; hasMore: boolean }> {
    try {
      const params: any = { id: mediaId };
      if (endCursor) params.end_cursor = endCursor;

      const res = await this.request('/v1/media/comments', params);

      const items = Array.isArray(res) ? res : (res?.comments || res?.items || []);
      const comments: HikerComment[] = items.map((c: any) => ({
        id: c.pk || c.id || '',
        username: c.user?.username || c.owner?.username || 'unknown',
        text: c.text || '',
        likes: c.comment_like_count || c.likes || 0,
        timestamp: c.created_at_utc
          ? new Date(c.created_at_utc * 1000).toISOString()
          : c.created_at || new Date().toISOString(),
        userId: c.user?.pk || c.user?.id || '',
      }));

      return {
        comments,
        nextCursor: res?.next_min_id || res?.end_cursor || undefined,
        hasMore: !!(res?.next_min_id || res?.end_cursor || res?.has_more_comments),
      };
    } catch (err: any) {
      this.logger.error(`Failed to get comments for ${mediaId}: ${err.message}`);
      return { comments: [], hasMore: false };
    }
  }

  /**
   * Get ALL comments for a post (handles pagination).
   * Cost: ceil(totalComments / 20) requests
   */
  async getAllPostComments(mediaId: string, maxComments = 500): Promise<HikerComment[]> {
    const allComments: HikerComment[] = [];
    let cursor: string | undefined;
    let hasMore = true;

    while (hasMore && allComments.length < maxComments) {
      const { comments, nextCursor, hasMore: more } = await this.getPostComments(mediaId, cursor);
      allComments.push(...comments);
      cursor = nextCursor;
      hasMore = more && !!cursor;

      if (comments.length === 0) break;
    }

    return allComments.slice(0, maxComments);
  }

  // ─── Likers ─────────────────────────────────────────────────────────────────

  /**
   * Get likers for a post.
   * Cost: 1 request
   */
  async getPostLikers(mediaId: string): Promise<{ count: number; users: string[] }> {
    try {
      const res = await this.request('/v1/media/likers', { id: mediaId });
      const users = Array.isArray(res) ? res : (res?.users || []);
      return {
        count: users.length,
        users: users.map((u: any) => u.username || u.user?.username || '').filter(Boolean),
      };
    } catch (err: any) {
      this.logger.error(`Failed to get likers for ${mediaId}: ${err.message}`);
      return { count: 0, users: [] };
    }
  }

  // ─── Internal ───────────────────────────────────────────────────────────────

  private async request(endpoint: string, params: Record<string, any> = {}): Promise<any> {
    this.requestCount++;
    try {
      const res = await this.client.get(endpoint, { params });
      return res.data;
    } catch (err: any) {
      // Don't count 5xx errors (they're free on HikerAPI)
      if (err.response?.status >= 500) {
        this.requestCount--;
      }
      throw err;
    }
  }

  private normalizePost(item: any): HikerPost {
    const mediaType = item.media_type || item.product_type;
    const isVideo = mediaType === 2 || mediaType === 'clips' || item.video_url;

    // Handle carousel (sidecar)
    const carouselMedia: Array<{ type: 'image' | 'video'; url: string; thumbnail?: string }> = [];
    if (item.carousel_media || item.resources) {
      const resources = item.carousel_media || item.resources || [];
      for (const r of resources) {
        const rType = r.media_type === 2 || r.video_url ? 'video' : 'image';
        carouselMedia.push({
          type: rType,
          url: rType === 'video' ? (r.video_url || r.thumbnail_url) : (r.thumbnail_url || r.image_versions2?.candidates?.[0]?.url || ''),
          thumbnail: r.thumbnail_url || r.image_versions2?.candidates?.[0]?.url || '',
        });
      }
    }

    return {
      id: String(item.pk || item.id || ''),
      shortCode: item.code || item.shortcode || '',
      type: isVideo ? 'video' : 'image',
      url: `https://www.instagram.com/p/${item.code || item.shortcode}/`,
      displayUrl: item.thumbnail_url || item.image_versions2?.candidates?.[0]?.url || '',
      videoUrl: item.video_url || undefined,
      caption: item.caption?.text || item.caption_text || '',
      timestamp: item.taken_at
        ? new Date(item.taken_at * 1000)
        : new Date(item.taken_at_timestamp || Date.now()),
      likesCount: item.like_count || item.likes || 0,
      commentsCount: item.comment_count || item.comments || 0,
      viewsCount: item.play_count || item.view_count || item.video_view_count || 0,
      username: item.user?.username || '',
      carouselMedia: carouselMedia.length > 0 ? carouselMedia : undefined,
    };
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface HikerUserProfile {
  pk: string;
  username: string;
  fullName: string;
  biography: string;
  followerCount: number;
  followingCount: number;
  mediaCount: number;
  isPrivate: boolean;
  profilePicUrl: string;
  isVerified: boolean;
}

export interface HikerPost {
  id: string;
  shortCode: string;
  type: 'image' | 'video';
  url: string;
  displayUrl: string;
  videoUrl?: string;
  caption: string;
  timestamp: Date;
  likesCount: number;
  commentsCount: number;
  viewsCount: number;
  username: string;
  carouselMedia?: Array<{ type: 'image' | 'video'; url: string; thumbnail?: string }>;
}

export interface HikerComment {
  id: string;
  username: string;
  text: string;
  likes: number;
  timestamp: string;
  userId: string;
}
