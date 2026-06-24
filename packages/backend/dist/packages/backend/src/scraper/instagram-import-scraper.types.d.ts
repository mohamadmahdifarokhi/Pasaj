export type InstagramMediaType = 'image' | 'video' | 'carousel' | 'reel';
export interface InstagramScrapedMedia {
    sourceId: string;
    sourceUrl: string;
    mediaType: InstagramMediaType;
    mediaUrls: string[];
    thumbnailUrls: string[];
    caption: string;
    hashtags: string[];
    timestamp: Date;
    dimensions?: {
        width: number;
        height: number;
    };
    duration?: number;
    isVideo: boolean;
}
export interface InstagramPost extends InstagramScrapedMedia {
    type: 'post';
    likeCount: number;
    commentCount: number;
}
export interface InstagramReel extends InstagramScrapedMedia {
    type: 'reel';
    playCount: number;
    likeCount: number;
}
export interface InstagramStory extends InstagramScrapedMedia {
    type: 'story';
    expiresAt: Date;
}
export interface InstagramPaginationCursor {
    hasNextPage: boolean;
    endCursor: string | null;
}
export interface InstagramImportOptions {
    contentTypes: ('posts' | 'reels' | 'stories')[];
    dateRange?: {
        start: Date;
        end: Date;
    };
    maxItems?: number;
    includeCarousels: boolean;
}
export interface InstagramImportResult {
    username: string;
    posts: InstagramPost[];
    reels: InstagramReel[];
    stories: InstagramStory[];
    totalFetched: number;
    errors: string[];
}
export interface InstagramAccountInfo {
    userId: string;
    username: string;
    fullName: string;
    biography: string;
    profilePicUrl: string;
    postCount: number;
    followerCount: number;
    followingCount: number;
    isPrivate: boolean;
    isVerified: boolean;
    externalUrl?: string;
}
export type InstagramScrapingErrorType = 'rate_limited' | 'auth_required' | 'not_found' | 'private_account' | 'network_error' | 'parse_error' | 'unknown';
export interface InstagramScrapingError {
    type: InstagramScrapingErrorType;
    message: string;
    statusCode?: number;
    retryable: boolean;
}
//# sourceMappingURL=instagram-import-scraper.types.d.ts.map