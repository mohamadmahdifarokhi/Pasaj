import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import * as cheerio from 'cheerio';
import {
  InstagramPost,
  InstagramReel,
  InstagramStory,
  InstagramMediaType,
  InstagramScrapedMedia,
  InstagramPaginationCursor,
  InstagramImportOptions,
  InstagramImportResult,
  InstagramAccountInfo,
  InstagramScrapingError,
  InstagramScrapingErrorType,
} from './instagram-import-scraper.types';

/**
 * Instagram Import Scraper Service
 *
 * Handles bulk import of Instagram content (posts, reels, stories) for the
 * Bulk Import System. Uses web scraping and unofficial API approaches since
 * the official Instagram API has restricted access.
 *
 * Scraping strategy:
 * 1. Try Instagram's internal web API (requires session cookies)
 * 2. Fall back to public profile page scraping
 * 3. Use the official Instagram Graph API when authorized credentials are available
 *
 * Requirements: 4.2, 4.3
 */
@Injectable()
export class InstagramImportScraperService {
  private readonly logger = new Logger(InstagramImportScraperService.name);

  // Instagram web app ID (public, used by instagram.com)
  private readonly IG_APP_ID = '936619743392459';

  // Batch size for pagination (Instagram returns up to 50 per page)
  private readonly PAGE_SIZE = 50;

  // Request timeout in ms
  private readonly REQUEST_TIMEOUT = 30000;

  // User agent mimicking a real browser
  private readonly USER_AGENT =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
    '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

  constructor(private readonly configService: ConfigService) {}

  /**
   * Fetch all media (posts, reels, stories) for an Instagram account.
   * Handles pagination automatically to retrieve all available content.
   *
   * Requirements: 4.2, 4.3
   *
   * @param username - Instagram username (without @)
   * @param options - Import options (content types, date range, max items)
   * @returns InstagramImportResult with all scraped media
   */
  async scrapeAccount(
    username: string,
    options: InstagramImportOptions,
  ): Promise<InstagramImportResult> {
    this.logger.log(
      `Starting Instagram scrape for @${username} with options: ${JSON.stringify(options)}`,
    );

    const result: InstagramImportResult = {
      username,
      posts: [],
      reels: [],
      stories: [],
      totalFetched: 0,
      errors: [],
    };

    // Fetch user ID first (needed for pagination)
    let userId: string | null = null;
    try {
      userId = await this.fetchUserId(username);
    } catch (error) {
      const msg = `Failed to fetch user ID for @${username}: ${this.getErrorMessage(error)}`;
      this.logger.error(msg);
      result.errors.push(msg);
      return result;
    }

    // Fetch posts if requested
    if (options.contentTypes.includes('posts')) {
      try {
        const posts = await this.fetchPosts(username, userId, options);
        result.posts = posts;
        result.totalFetched += posts.length;
        this.logger.log(`Fetched ${posts.length} posts for @${username}`);
      } catch (error) {
        const msg = `Failed to fetch posts for @${username}: ${this.getErrorMessage(error)}`;
        this.logger.error(msg);
        result.errors.push(msg);
      }
    }

    // Fetch reels if requested
    if (options.contentTypes.includes('reels')) {
      try {
        const reels = await this.fetchReels(username, userId, options);
        result.reels = reels;
        result.totalFetched += reels.length;
        this.logger.log(`Fetched ${reels.length} reels for @${username}`);
      } catch (error) {
        const msg = `Failed to fetch reels for @${username}: ${this.getErrorMessage(error)}`;
        this.logger.error(msg);
        result.errors.push(msg);
      }
    }

    // Fetch stories if requested (requires authentication)
    if (options.contentTypes.includes('stories')) {
      try {
        const stories = await this.fetchStories(username, userId, options);
        result.stories = stories;
        result.totalFetched += stories.length;
        this.logger.log(`Fetched ${stories.length} stories for @${username}`);
      } catch (error) {
        const msg = `Failed to fetch stories for @${username}: ${this.getErrorMessage(error)}`;
        this.logger.warn(msg);
        result.errors.push(msg);
      }
    }

    this.logger.log(
      `Scrape complete for @${username}: ${result.totalFetched} items total`,
    );

    return result;
  }

  /**
   * Fetch posts for an Instagram account with cursor-based pagination.
   * Fetches in chronological order starting from most recent (requirement 4.3).
   *
   * @param username - Instagram username
   * @param userId - Instagram user ID
   * @param options - Import options
   * @returns Array of InstagramPost objects
   */
  async fetchPosts(
    username: string,
    userId: string,
    options: InstagramImportOptions,
  ): Promise<InstagramPost[]> {
    const posts: InstagramPost[] = [];
    let cursor: InstagramPaginationCursor = { hasNextPage: true, endCursor: null };
    const maxItems = options.maxItems ?? Infinity;

    while (cursor.hasNextPage && posts.length < maxItems) {
      const remaining = maxItems - posts.length;
      const pageSize = Math.min(this.PAGE_SIZE, remaining);

      const page = await this.fetchPostsPage(username, userId, cursor.endCursor, pageSize);

      for (const post of page.items) {
        // Apply date range filter if specified
        if (options.dateRange) {
          const postDate = new Date(post.timestamp);
          if (postDate < options.dateRange.start) {
            // Posts are in reverse chronological order; stop if we've gone past start date
            cursor.hasNextPage = false;
            break;
          }
          if (postDate > options.dateRange.end) {
            continue; // Skip posts newer than end date
          }
        }

        posts.push(post);

        if (posts.length >= maxItems) {
          cursor.hasNextPage = false;
          break;
        }
      }

      cursor = page.cursor;

      // Small delay to avoid rate limiting
      if (cursor.hasNextPage) {
        await this.sleep(500);
      }
    }

    return posts;
  }

  /**
   * Fetch reels for an Instagram account with cursor-based pagination.
   *
   * @param username - Instagram username
   * @param userId - Instagram user ID
   * @param options - Import options
   * @returns Array of InstagramReel objects
   */
  async fetchReels(
    username: string,
    userId: string,
    options: InstagramImportOptions,
  ): Promise<InstagramReel[]> {
    const reels: InstagramReel[] = [];
    let cursor: InstagramPaginationCursor = { hasNextPage: true, endCursor: null };
    const maxItems = options.maxItems ?? Infinity;

    while (cursor.hasNextPage && reels.length < maxItems) {
      const remaining = maxItems - reels.length;
      const pageSize = Math.min(this.PAGE_SIZE, remaining);

      const page = await this.fetchReelsPage(username, userId, cursor.endCursor, pageSize);

      for (const reel of page.items) {
        if (options.dateRange) {
          const reelDate = new Date(reel.timestamp);
          if (reelDate < options.dateRange.start) {
            cursor.hasNextPage = false;
            break;
          }
          if (reelDate > options.dateRange.end) {
            continue;
          }
        }

        reels.push(reel);

        if (reels.length >= maxItems) {
          cursor.hasNextPage = false;
          break;
        }
      }

      cursor = page.cursor;

      if (cursor.hasNextPage) {
        await this.sleep(500);
      }
    }

    return reels;
  }

  /**
   * Fetch stories for an Instagram account.
   * Stories require authentication and are ephemeral (24h).
   *
   * @param username - Instagram username
   * @param userId - Instagram user ID
   * @param options - Import options
   * @returns Array of InstagramStory objects
   */
  async fetchStories(
    username: string,
    userId: string,
    options: InstagramImportOptions,
  ): Promise<InstagramStory[]> {
    // Stories require authentication via session cookies or API token
    const sessionCookies = this.configService.get<string>('INSTAGRAM_SESSION_COOKIES');
    const apiToken = this.configService.get<string>('INSTAGRAM_API_TOKEN');

    if (apiToken) {
      return this.fetchStoriesViaGraphApi(userId, apiToken);
    }

    if (sessionCookies) {
      return this.fetchStoriesViaSession(userId, sessionCookies);
    }

    this.logger.warn(
      `Story scraping requires INSTAGRAM_SESSION_COOKIES or INSTAGRAM_API_TOKEN. ` +
      `Skipping stories for @${username}.`,
    );
    return [];
  }

  /**
   * Fetch the Instagram user ID for a given username.
   * The user ID is required for pagination API calls.
   *
   * @param username - Instagram username
   * @returns Instagram user ID string
   */
  async fetchUserId(username: string): Promise<string> {
    try {
      // Try the internal web profile info API first
      const response = await axios.get(
        `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
        {
          headers: this.buildHeaders(),
          timeout: this.REQUEST_TIMEOUT,
        },
      );

      const userId = response.data?.data?.user?.id;
      if (userId) {
        this.logger.debug(`Fetched user ID for @${username}: ${userId}`);
        return String(userId);
      }

      throw new Error('User ID not found in response');
    } catch (error) {
      this.logger.warn(
        `Failed to fetch user ID via web API for @${username}, trying web scraping: ${this.getErrorMessage(error)}`,
      );
      return this.fetchUserIdViaWebScraping(username);
    }
  }

  /**
   * Extract media URLs and metadata from a scraped post node.
   * Handles single images, carousels, and videos.
   *
   * @param node - Raw Instagram post node from API/scraping
   * @returns InstagramScrapedMedia with extracted URLs and metadata
   */
  extractMediaFromNode(node: Record<string, unknown>): InstagramScrapedMedia {
    const mediaType = this.detectMediaType(node);
    const mediaUrls: string[] = [];
    const thumbnailUrls: string[] = [];

    if (mediaType === 'carousel') {
      // Extract all carousel items
      const edges = (node.edge_sidecar_to_children as { edges?: Array<{ node: Record<string, unknown> }> })?.edges ?? [];
      for (const edge of edges) {
        const childNode = edge.node;
        const url = this.extractMediaUrl(childNode);
        if (url) mediaUrls.push(url);
        const thumb = this.extractThumbnailUrl(childNode);
        if (thumb) thumbnailUrls.push(thumb);
      }
    } else {
      const url = this.extractMediaUrl(node);
      if (url) mediaUrls.push(url);
      const thumb = this.extractThumbnailUrl(node);
      if (thumb) thumbnailUrls.push(thumb);
    }

    const caption = this.extractCaption(node);
    const hashtags = this.extractHashtags(caption);
    const timestamp = Number(node.taken_at_timestamp ?? node.taken_at ?? 0);

    return {
      sourceId: String(node.id ?? node.pk ?? ''),
      sourceUrl: `https://www.instagram.com/p/${node.shortcode ?? ''}/`,
      mediaType,
      mediaUrls,
      thumbnailUrls,
      caption,
      hashtags,
      timestamp: timestamp ? new Date(timestamp * 1000) : new Date(),
      dimensions: this.extractDimensions(node),
      duration: this.extractDuration(node),
      isVideo: mediaType === 'video' || mediaType === 'reel',
    };
  }

  /**
   * Fetch account profile information for an Instagram username.
   * Useful for estimating import size and validating account accessibility.
   *
   * Requirements: 4.2
   *
   * @param username - Instagram username (without @)
   * @returns InstagramAccountInfo with profile metadata
   * @throws Error if account not found or not accessible
   */
  async fetchAccountInfo(username: string): Promise<InstagramAccountInfo> {
    this.logger.log(`Fetching account info for @${username}`);

    try {
      const response = await axios.get(
        `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
        {
          headers: this.buildHeaders(),
          timeout: this.REQUEST_TIMEOUT,
        },
      );

      const user = response.data?.data?.user;
      if (!user) {
        throw this.createScrapingError('not_found', `Account @${username} not found`);
      }

      if (user.is_private) {
        throw this.createScrapingError(
          'private_account',
          `Account @${username} is private and cannot be scraped without authentication`,
        );
      }

      return {
        userId: String(user.id),
        username: String(user.username),
        fullName: String(user.full_name ?? ''),
        biography: String(user.biography ?? ''),
        profilePicUrl: String(user.profile_pic_url_hd ?? user.profile_pic_url ?? ''),
        postCount: Number(user.edge_owner_to_timeline_media?.count ?? 0),
        followerCount: Number(user.edge_followed_by?.count ?? 0),
        followingCount: Number(user.edge_follow?.count ?? 0),
        isPrivate: Boolean(user.is_private),
        isVerified: Boolean(user.is_verified),
        externalUrl: user.external_url ? String(user.external_url) : undefined,
      };
    } catch (error) {
      if ((error as InstagramScrapingError).type) {
        throw error;
      }
      // Try fallback via web scraping
      return this.fetchAccountInfoViaWebScraping(username);
    }
  }

  /**
   * Classify an HTTP error into a structured scraping error.
   * Helps determine retry strategy for failed requests.
   *
   * @param error - The caught error
   * @returns Structured InstagramScrapingError
   */
  classifyError(error: unknown): InstagramScrapingError {
    if ((error as InstagramScrapingError).type) {
      return error as InstagramScrapingError;
    }

    const axiosError = error as { response?: { status?: number; data?: unknown }; code?: string; message?: string };

    if (axiosError.response?.status) {
      const status = axiosError.response.status;

      if (status === 429) {
        return this.createScrapingError('rate_limited', 'Instagram rate limit reached', status);
      }
      if (status === 401 || status === 403) {
        return this.createScrapingError('auth_required', 'Authentication required', status);
      }
      if (status === 404) {
        return this.createScrapingError('not_found', 'Resource not found', status);
      }
    }

    if (axiosError.code === 'ECONNREFUSED' || axiosError.code === 'ENOTFOUND' || axiosError.code === 'ETIMEDOUT') {
      return this.createScrapingError('network_error', `Network error: ${axiosError.code}`);
    }

    return this.createScrapingError('unknown', this.getErrorMessage(error));
  }

  // ─── Private helpers ────────────────────────────────────────────────────────

  /**
   * Fetch a single page of posts using Instagram's GraphQL API.
   */
  private async fetchPostsPage(
    username: string,
    userId: string,
    afterCursor: string | null,
    pageSize: number,
  ): Promise<{ items: InstagramPost[]; cursor: InstagramPaginationCursor }> {
    try {
      return await this.fetchPostsPageViaGraphQL(userId, afterCursor, pageSize);
    } catch (error) {
      this.logger.warn(
        `GraphQL posts fetch failed for @${username}, trying web scraping: ${this.getErrorMessage(error)}`,
      );
      // Fall back to web scraping for first page only
      if (!afterCursor) {
        return this.fetchPostsPageViaWebScraping(username);
      }
      throw error;
    }
  }

  /**
   * Fetch posts page via Instagram's GraphQL endpoint.
   */
  private async fetchPostsPageViaGraphQL(
    userId: string,
    afterCursor: string | null,
    pageSize: number,
  ): Promise<{ items: InstagramPost[]; cursor: InstagramPaginationCursor }> {
    const variables = JSON.stringify({
      id: userId,
      first: pageSize,
      after: afterCursor,
    });

    const response = await axios.get(
      `https://www.instagram.com/graphql/query/`,
      {
        params: {
          query_hash: 'e769aa130647d2354c40ea6a439bfc08', // Posts query hash
          variables,
        },
        headers: this.buildHeaders(),
        timeout: this.REQUEST_TIMEOUT,
      },
    );

    const media = response.data?.data?.user?.edge_owner_to_timeline_media;
    if (!media) {
      throw new Error('No media data in GraphQL response');
    }

    const pageInfo = media.page_info;
    const edges: Array<{ node: Record<string, unknown> }> = media.edges ?? [];

    const items: InstagramPost[] = edges.map((edge) => {
      const scraped = this.extractMediaFromNode(edge.node);
      return {
        ...scraped,
        type: 'post' as const,
        likeCount: Number((edge.node.edge_media_preview_like as { count?: number })?.count ?? 0),
        commentCount: Number((edge.node.edge_media_to_comment as { count?: number })?.count ?? 0),
      };
    });

    return {
      items,
      cursor: {
        hasNextPage: Boolean(pageInfo?.has_next_page),
        endCursor: pageInfo?.end_cursor ?? null,
      },
    };
  }

  /**
   * Fetch posts page via web scraping (fallback for first page).
   */
  private async fetchPostsPageViaWebScraping(
    username: string,
  ): Promise<{ items: InstagramPost[]; cursor: InstagramPaginationCursor }> {
    const response = await axios.get(
      `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
      {
        headers: this.buildHeaders(),
        timeout: this.REQUEST_TIMEOUT,
      },
    );

    const user = response.data?.data?.user;
    const media = user?.edge_owner_to_timeline_media;
    const edges: Array<{ node: Record<string, unknown> }> = media?.edges ?? [];

    const items: InstagramPost[] = edges.map((edge) => {
      const scraped = this.extractMediaFromNode(edge.node);
      return {
        ...scraped,
        type: 'post' as const,
        likeCount: Number((edge.node.edge_media_preview_like as { count?: number })?.count ?? 0),
        commentCount: Number((edge.node.edge_media_to_comment as { count?: number })?.count ?? 0),
      };
    });

    return {
      items,
      cursor: {
        hasNextPage: Boolean(media?.page_info?.has_next_page),
        endCursor: media?.page_info?.end_cursor ?? null,
      },
    };
  }

  /**
   * Fetch a single page of reels using Instagram's reels API.
   * Falls back to web profile info for the first page if GraphQL fails.
   */
  private async fetchReelsPage(
    username: string,
    userId: string,
    afterCursor: string | null,
    pageSize: number,
  ): Promise<{ items: InstagramReel[]; cursor: InstagramPaginationCursor }> {
    try {
      const variables = JSON.stringify({
        id: userId,
        first: pageSize,
        after: afterCursor,
      });

      const response = await axios.get(
        `https://www.instagram.com/graphql/query/`,
        {
          params: {
            query_hash: 'b1245d9d251dff47d91080fbdd6b274a', // Reels query hash
            variables,
          },
          headers: this.buildHeaders(),
          timeout: this.REQUEST_TIMEOUT,
        },
      );

      const reelsData = response.data?.data?.user?.edge_felix_video_timeline;
      if (!reelsData) {
        throw new Error('No reels data in GraphQL response');
      }

      const pageInfo = reelsData.page_info;
      const edges: Array<{ node: Record<string, unknown> }> = reelsData.edges ?? [];

      const items: InstagramReel[] = edges.map((edge) => {
        const scraped = this.extractMediaFromNode(edge.node);
        return {
          ...scraped,
          type: 'reel' as const,
          playCount: Number((edge.node.video_view_count as number) ?? 0),
          likeCount: Number((edge.node.edge_media_preview_like as { count?: number })?.count ?? 0),
        };
      });

      return {
        items,
        cursor: {
          hasNextPage: Boolean(pageInfo?.has_next_page),
          endCursor: pageInfo?.end_cursor ?? null,
        },
      };
    } catch (error) {
      this.logger.warn(
        `Reels GraphQL fetch failed for @${username}: ${this.getErrorMessage(error)}`,
      );

      // Fall back to web profile info for first page only
      if (!afterCursor) {
        return this.fetchReelsPageViaWebScraping(username);
      }

      return { items: [], cursor: { hasNextPage: false, endCursor: null } };
    }
  }

  /**
   * Fetch reels page via web scraping (fallback for first page).
   * Uses the web profile info endpoint to get reels from the user's profile.
   */
  private async fetchReelsPageViaWebScraping(
    username: string,
  ): Promise<{ items: InstagramReel[]; cursor: InstagramPaginationCursor }> {
    try {
      const response = await axios.get(
        `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
        {
          headers: this.buildHeaders(),
          timeout: this.REQUEST_TIMEOUT,
        },
      );

      const user = response.data?.data?.user;
      const reelsData = user?.edge_felix_video_timeline;
      const edges: Array<{ node: Record<string, unknown> }> = reelsData?.edges ?? [];

      const items: InstagramReel[] = edges.map((edge) => {
        const scraped = this.extractMediaFromNode(edge.node);
        return {
          ...scraped,
          type: 'reel' as const,
          playCount: Number((edge.node.video_view_count as number) ?? 0),
          likeCount: Number((edge.node.edge_media_preview_like as { count?: number })?.count ?? 0),
        };
      });

      return {
        items,
        cursor: {
          hasNextPage: Boolean(reelsData?.page_info?.has_next_page),
          endCursor: reelsData?.page_info?.end_cursor ?? null,
        },
      };
    } catch (error) {
      this.logger.warn(
        `Reels web scraping fallback failed for @${username}: ${this.getErrorMessage(error)}`,
      );
      return { items: [], cursor: { hasNextPage: false, endCursor: null } };
    }
  }

  /**
   * Fetch stories via Instagram Graph API (requires OAuth token).
   */
  private async fetchStoriesViaGraphApi(
    userId: string,
    apiToken: string,
  ): Promise<InstagramStory[]> {
    try {
      const response = await axios.get(
        `https://graph.instagram.com/${userId}/stories`,
        {
          params: {
            access_token: apiToken,
            fields: 'id,media_type,media_url,thumbnail_url,timestamp,caption',
          },
          timeout: this.REQUEST_TIMEOUT,
        },
      );

      const stories: InstagramStory[] = (response.data?.data ?? []).map(
        (item: Record<string, unknown>) => ({
          sourceId: String(item.id ?? ''),
          sourceUrl: String(item.media_url ?? ''),
          mediaType: String(item.media_type ?? 'IMAGE').toLowerCase() === 'video' ? 'video' as InstagramMediaType : 'image' as InstagramMediaType,
          mediaUrls: [String(item.media_url ?? '')].filter(Boolean),
          thumbnailUrls: item.thumbnail_url ? [String(item.thumbnail_url)] : [],
          caption: String(item.caption ?? ''),
          hashtags: this.extractHashtags(String(item.caption ?? '')),
          timestamp: item.timestamp ? new Date(String(item.timestamp)) : new Date(),
          isVideo: String(item.media_type ?? '').toUpperCase() === 'VIDEO',
          type: 'story' as const,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // Stories expire in 24h
        }),
      );

      return stories;
    } catch (error) {
      this.logger.error(
        `Failed to fetch stories via Graph API: ${this.getErrorMessage(error)}`,
      );
      return [];
    }
  }

  /**
   * Fetch stories via session cookies (authenticated web scraping).
   */
  private async fetchStoriesViaSession(
    userId: string,
    sessionCookies: string,
  ): Promise<InstagramStory[]> {
    try {
      const response = await axios.get(
        `https://www.instagram.com/api/v1/feed/reels_media/?reel_ids=${userId}`,
        {
          headers: {
            ...this.buildHeaders(),
            Cookie: sessionCookies,
          },
          timeout: this.REQUEST_TIMEOUT,
        },
      );

      const reels = response.data?.reels ?? {};
      const userReel = reels[userId];
      const items: Array<Record<string, unknown>> = userReel?.items ?? [];

      const stories: InstagramStory[] = items.map((item) => {
        const isVideo = item.media_type === 2;
        const mediaUrl = isVideo
          ? (item.video_versions as Array<{ url: string }>)?.[0]?.url ?? ''
          : (item.image_versions2 as { candidates?: Array<{ url: string }> })?.candidates?.[0]?.url ?? '';

        return {
          sourceId: String(item.id ?? item.pk ?? ''),
          sourceUrl: mediaUrl,
          mediaType: isVideo ? 'video' as InstagramMediaType : 'image' as InstagramMediaType,
          mediaUrls: [mediaUrl].filter(Boolean),
          thumbnailUrls: [],
          caption: String((item.caption as { text?: string })?.text ?? ''),
          hashtags: this.extractHashtags(String((item.caption as { text?: string })?.text ?? '')),
          timestamp: item.taken_at ? new Date(Number(item.taken_at) * 1000) : new Date(),
          isVideo,
          type: 'story' as const,
          expiresAt: item.expiring_at
            ? new Date(Number(item.expiring_at) * 1000)
            : new Date(Date.now() + 24 * 60 * 60 * 1000),
        };
      });

      return stories;
    } catch (error) {
      this.logger.error(
        `Failed to fetch stories via session: ${this.getErrorMessage(error)}`,
      );
      return [];
    }
  }

  /**
   * Fetch account info via web scraping (fallback).
   */
  private async fetchAccountInfoViaWebScraping(username: string): Promise<InstagramAccountInfo> {
    try {
      const response = await axios.get(
        `https://www.instagram.com/${encodeURIComponent(username)}/`,
        {
          headers: {
            'User-Agent': this.USER_AGENT,
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
          },
          timeout: this.REQUEST_TIMEOUT,
        },
      );

      const $ = cheerio.load(response.data as string);
      const scripts = $('script').toArray();

      for (const script of scripts) {
        const content = $(script).html() ?? '';

        // Try to find shared_data or similar JSON blob
        const sharedDataMatch = content.match(/window\._sharedData\s*=\s*({.+?});/);
        if (sharedDataMatch?.[1]) {
          try {
            const data = JSON.parse(sharedDataMatch[1]);
            const user = data?.entry_data?.ProfilePage?.[0]?.graphql?.user;
            if (user) {
              return {
                userId: String(user.id),
                username: String(user.username),
                fullName: String(user.full_name ?? ''),
                biography: String(user.biography ?? ''),
                profilePicUrl: String(user.profile_pic_url_hd ?? ''),
                postCount: Number(user.edge_owner_to_timeline_media?.count ?? 0),
                followerCount: Number(user.edge_followed_by?.count ?? 0),
                followingCount: Number(user.edge_follow?.count ?? 0),
                isPrivate: Boolean(user.is_private),
                isVerified: Boolean(user.is_verified),
                externalUrl: user.external_url ? String(user.external_url) : undefined,
              };
            }
          } catch {
            // JSON parse failed, continue
          }
        }

        // Try alternate pattern with additional data script
        const additionalDataMatch = content.match(/"user":\{(.+?)\},"edge_/);
        if (additionalDataMatch) {
          try {
            const userJson = `{"user":{${additionalDataMatch[1]}}`;
            const parsed = JSON.parse(userJson + '}');
            const user = parsed.user;
            if (user?.id) {
              return {
                userId: String(user.id),
                username: String(user.username ?? username),
                fullName: String(user.full_name ?? ''),
                biography: String(user.biography ?? ''),
                profilePicUrl: String(user.profile_pic_url_hd ?? user.profile_pic_url ?? ''),
                postCount: 0,
                followerCount: 0,
                followingCount: 0,
                isPrivate: Boolean(user.is_private),
                isVerified: Boolean(user.is_verified),
                externalUrl: user.external_url ? String(user.external_url) : undefined,
              };
            }
          } catch {
            // JSON parse failed, continue
          }
        }
      }

      throw this.createScrapingError(
        'parse_error',
        `Could not extract account info for @${username} via web scraping`,
      );
    } catch (error) {
      if ((error as InstagramScrapingError).type) {
        throw error;
      }
      throw this.createScrapingError(
        'network_error',
        `Failed to fetch account info for @${username}: ${this.getErrorMessage(error)}`,
      );
    }
  }

  /**
   * Create a structured scraping error.
   */
  private createScrapingError(
    type: InstagramScrapingErrorType,
    message: string,
    statusCode?: number,
  ): InstagramScrapingError {
    const retryable = type === 'rate_limited' || type === 'network_error';
    return { type, message, statusCode, retryable };
  }

  /**
   * Fetch user ID via web scraping (fallback).
   */
  private async fetchUserIdViaWebScraping(username: string): Promise<string> {
    const response = await axios.get(
      `https://www.instagram.com/${encodeURIComponent(username)}/`,
      {
        headers: {
          'User-Agent': this.USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        timeout: this.REQUEST_TIMEOUT,
      },
    );

    const $ = cheerio.load(response.data as string);

    // Try to extract from script tags
    const scripts = $('script').toArray();
    for (const script of scripts) {
      const content = $(script).html() ?? '';
      const match = content.match(/"owner":\{"id":"(\d+)"/);
      if (match?.[1]) {
        return match[1];
      }
      // Try alternate pattern
      const match2 = content.match(/"profilePage_(\d+)"/);
      if (match2?.[1]) {
        return match2[1];
      }
    }

    throw new Error(`Could not extract user ID for @${username} via web scraping`);
  }

  /**
   * Detect the media type of an Instagram post node.
   */
  private detectMediaType(node: Record<string, unknown>): InstagramMediaType {
    const typename = String(node.__typename ?? '');
    const mediaType = Number(node.media_type ?? 0);

    if (typename === 'GraphSidecar' || mediaType === 8) return 'carousel';
    if (typename === 'GraphVideo' || mediaType === 2) return 'video';
    if (typename === 'GraphImage' || mediaType === 1) return 'image';

    // Check for video indicators
    if (node.is_video === true || node.video_url) return 'video';
    if (node.edge_sidecar_to_children) return 'carousel';

    return 'image';
  }

  /**
   * Extract the primary media URL from a node.
   */
  private extractMediaUrl(node: Record<string, unknown>): string | null {
    // Video URL
    if (node.video_url) return String(node.video_url);

    // Video versions array (mobile API format)
    const videoVersions = node.video_versions as Array<{ url: string }> | undefined;
    if (videoVersions?.length) return videoVersions[0].url;

    // Display URL (web format)
    if (node.display_url) return String(node.display_url);

    // Image versions (mobile API format)
    const imageVersions = node.image_versions2 as { candidates?: Array<{ url: string }> } | undefined;
    if (imageVersions?.candidates?.length) return imageVersions.candidates[0].url;

    return null;
  }

  /**
   * Extract the thumbnail URL from a node.
   */
  private extractThumbnailUrl(node: Record<string, unknown>): string | null {
    // Thumbnail URL for videos
    if (node.thumbnail_src) return String(node.thumbnail_src);

    // Display URL as thumbnail for images
    if (node.display_url) return String(node.display_url);

    // Image versions
    const imageVersions = node.image_versions2 as { candidates?: Array<{ url: string }> } | undefined;
    if (imageVersions?.candidates?.length) return imageVersions.candidates[0].url;

    return null;
  }

  /**
   * Extract caption text from a node.
   */
  private extractCaption(node: Record<string, unknown>): string {
    // Web API format
    const captionEdges = (node.edge_media_to_caption as { edges?: Array<{ node: { text: string } }> })?.edges;
    if (captionEdges?.length) return captionEdges[0].node.text;

    // Mobile API format
    const caption = node.caption as { text?: string } | string | null | undefined;
    if (typeof caption === 'string') return caption;
    if (caption?.text) return caption.text;

    return '';
  }

  /**
   * Extract hashtags from caption text.
   */
  private extractHashtags(caption: string): string[] {
    if (!caption) return [];
    const matches = caption.match(/#[\w\u0600-\u06FF]+/g) ?? [];
    return matches.map((tag) => tag.slice(1)); // Remove # prefix
  }

  /**
   * Extract dimensions from a node.
   */
  private extractDimensions(
    node: Record<string, unknown>,
  ): { width: number; height: number } | undefined {
    const dims = node.dimensions as { width?: number; height?: number } | undefined;
    if (dims?.width && dims?.height) {
      return { width: dims.width, height: dims.height };
    }
    return undefined;
  }

  /**
   * Extract video duration from a node.
   */
  private extractDuration(node: Record<string, unknown>): number | undefined {
    if (node.video_duration) return Number(node.video_duration);
    return undefined;
  }

  /**
   * Build common HTTP headers for Instagram requests.
   */
  private buildHeaders(): Record<string, string> {
    return {
      'User-Agent': this.USER_AGENT,
      'X-IG-App-ID': this.IG_APP_ID,
      Accept: '*/*',
      'Accept-Language': 'en-US,en;q=0.5',
      'Accept-Encoding': 'gzip, deflate, br',
      Connection: 'keep-alive',
      'Sec-Fetch-Dest': 'empty',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Site': 'same-origin',
    };
  }

  /**
   * Sleep for a given number of milliseconds.
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Extract a readable error message.
   */
  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) return error.message;
    return String(error);
  }
}
