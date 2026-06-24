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
  expiresIn?: number; // seconds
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

/**
 * Image optimization options for CDN delivery
 * Supports automatic format optimization (requirement 16.4)
 */
export interface ImageOptimizationOptions {
  width?: number;
  height?: number;
  quality?: number; // 1-100, default 85
  format?: 'webp' | 'avif' | 'original';
  fit?: 'cover' | 'contain' | 'fill';
}

/**
 * CDN statistics for monitoring (requirement 23.3)
 */
export interface CDNStats {
  cacheHitRate: number;
  bandwidthBytes: number;
  requestsTotal: number;
  requestsHit: number;
  requestsMiss: number;
}

/**
 * Options for content-based cache tagging
 */
export interface CacheTagOptions {
  userId?: string;
  contentId?: string;
  contentType?: 'video' | 'image';
  tags?: string[];
}
