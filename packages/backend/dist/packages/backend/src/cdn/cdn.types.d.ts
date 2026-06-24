export interface UploadOptions {
    fileName: string;
    contentType: string;
    isPublic?: boolean;
    metadata?: Record<string, string>;
    cacheControl?: string;
}
export interface UploadResult {
    url: string;
    cdnUrl: string;
    key: string;
    size: number;
    etag?: string;
}
export interface SignedUrlOptions {
    expiresIn?: number;
    contentType?: string;
    contentDisposition?: string;
}
export interface PurgeOptions {
    urls?: string[];
    tags?: string[];
    purgeAll?: boolean;
}
export interface PurgeResult {
    success: boolean;
    purgedCount: number;
    errors?: string[];
}
export type CDNProvider = 'arvancloud' | 'bunnynet';
export interface CDNConfig {
    apiKey: string;
    endpoint: string;
    bucketName: string;
    region: string;
    publicUrl: string;
    signedUrlExpiry: number;
    cacheTTL: number;
    maxFileSize: number;
}
export interface ImageOptimizationOptions {
    width?: number;
    height?: number;
    quality?: number;
    format?: 'webp' | 'avif' | 'original';
    fit?: 'cover' | 'contain' | 'fill';
}
export interface CDNStats {
    cacheHitRate: number;
    bandwidthBytes: number;
    requestsTotal: number;
    requestsHit: number;
    requestsMiss: number;
}
export interface CacheTagOptions {
    userId?: string;
    contentId?: string;
    contentType?: 'video' | 'image';
    tags?: string[];
}
//# sourceMappingURL=cdn.types.d.ts.map