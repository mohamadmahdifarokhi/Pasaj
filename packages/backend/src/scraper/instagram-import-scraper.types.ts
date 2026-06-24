/**
 * Types for the Instagram Import Scraper Service
 * Requirements: 4.2, 4.3
 */

/**
 * Supported Instagram media types
 */
export type InstagramMediaType = 'image' | 'video' | 'carousel' | 'reel';

/**
 * Base scraped media data extracted from an Instagram post/reel/story node
 */
export interface InstagramScrapedMedia {
  /** Instagram's internal post ID */
  sourceId: string;
  /** Public URL to the post (e.g. https://www.instagram.com/p/ABC123/) */
  sourceUrl: string;
  /** Type of media */
  mediaType: InstagramMediaType;
  /** Direct URLs to the media files (images or videos) */
  mediaUrls: string[];
  /** Thumbnail image URLs */
  thumbnailUrls: string[];
  /** Post caption text (may contain Persian/Arabic text) */
  caption: string;
  /** Hashtags extracted from caption (without # prefix) */
  hashtags: string[];
  /** When the post was created */
  timestamp: Date;
  /** Video/image dimensions if available */
  dimensions?: { width: number; height: number };
  /** Video duration in seconds (for video content) */
  duration?: number;
  /** Whether this is a video */
  isVideo: boolean;
}

/**
 * Instagram post (feed post)
 */
export interface InstagramPost extends InstagramScrapedMedia {
  type: 'post';
  likeCount: number;
  commentCount: number;
}

/**
 * Instagram reel (short video)
 */
export interface InstagramReel extends InstagramScrapedMedia {
  type: 'reel';
  playCount: number;
  likeCount: number;
}

/**
 * Instagram story (ephemeral content)
 */
export interface InstagramStory extends InstagramScrapedMedia {
  type: 'story';
  /** When the story expires (24h after posting) */
  expiresAt: Date;
}

/**
 * Cursor for paginating through Instagram content
 */
export interface InstagramPaginationCursor {
  /** Whether there are more pages to fetch */
  hasNextPage: boolean;
  /** Cursor string to pass to the next page request */
  endCursor: string | null;
}

/**
 * Options for importing Instagram content
 */
export interface InstagramImportOptions {
  /** Which content types to import */
  contentTypes: ('posts' | 'reels' | 'stories')[];
  /** Optional date range filter */
  dateRange?: { start: Date; end: Date };
  /** Maximum number of items to import (per content type) */
  maxItems?: number;
  /** Whether to include carousel posts */
  includeCarousels: boolean;
}

/**
 * Result of scraping an Instagram account
 */
export interface InstagramImportResult {
  /** Instagram username that was scraped */
  username: string;
  /** Scraped posts */
  posts: InstagramPost[];
  /** Scraped reels */
  reels: InstagramReel[];
  /** Scraped stories */
  stories: InstagramStory[];
  /** Total number of items fetched across all content types */
  totalFetched: number;
  /** Any errors encountered during scraping */
  errors: string[];
}

/**
 * Instagram account profile information.
 * Used to estimate import size and validate account accessibility.
 */
export interface InstagramAccountInfo {
  /** Instagram user ID */
  userId: string;
  /** Instagram username */
  username: string;
  /** Display name */
  fullName: string;
  /** Profile biography */
  biography: string;
  /** Profile picture URL */
  profilePicUrl: string;
  /** Total number of posts */
  postCount: number;
  /** Number of followers */
  followerCount: number;
  /** Number of accounts followed */
  followingCount: number;
  /** Whether the account is private */
  isPrivate: boolean;
  /** Whether the account is verified */
  isVerified: boolean;
  /** External URL in bio */
  externalUrl?: string;
}

/**
 * Error types for categorizing scraping failures.
 * Helps determine retry strategy.
 */
export type InstagramScrapingErrorType =
  | 'rate_limited'
  | 'auth_required'
  | 'not_found'
  | 'private_account'
  | 'network_error'
  | 'parse_error'
  | 'unknown';

/**
 * Structured error from scraping operations
 */
export interface InstagramScrapingError {
  type: InstagramScrapingErrorType;
  message: string;
  statusCode?: number;
  retryable: boolean;
}
