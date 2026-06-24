import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as https from 'https';
import * as http from 'http';
import {
  UploadOptions,
  UploadResult,
  SignedUrlOptions,
  PurgeOptions,
  PurgeResult,
  CDNProvider,
  ImageOptimizationOptions,
  CDNStats,
  CacheTagOptions,
} from './cdn.types';

@Injectable()
export class CDNService {
  private readonly logger = new Logger(CDNService.name);
  private readonly arvancloudConfig: any;
  private readonly defaultProvider: CDNProvider;

  constructor(private readonly configService: ConfigService) {
    this.arvancloudConfig = this.configService.get('cdn.arvancloud');
    this.defaultProvider = this.configService.get('cdn.defaultProvider') as CDNProvider;
  }

  /**
   * Upload a file to ArvanCloud CDN
   */
  async uploadFile(
    buffer: Buffer,
    options: UploadOptions,
    provider: CDNProvider = this.defaultProvider,
  ): Promise<UploadResult> {
    if (provider === 'arvancloud') {
      return this.uploadToArvanCloud(buffer, options);
    }
    throw new Error(`Provider ${provider} not implemented`);
  }

  /**
   * Generate a signed URL for private content access
   */
  async generateSignedUrl(
    key: string,
    options: SignedUrlOptions = {},
    provider: CDNProvider = this.defaultProvider,
  ): Promise<string> {
    if (provider === 'arvancloud') {
      return this.generateArvanCloudSignedUrl(key, options);
    }
    throw new Error(`Provider ${provider} not implemented`);
  }

  /**
   * Purge content from CDN cache
   */
  async purgeCache(
    options: PurgeOptions,
    provider: CDNProvider = this.defaultProvider,
  ): Promise<PurgeResult> {
    if (provider === 'arvancloud') {
      return this.purgeArvanCloudCache(options);
    }
    throw new Error(`Provider ${provider} not implemented`);
  }

  /**
   * Delete a file from CDN storage
   */
  async deleteFile(
    key: string,
    provider: CDNProvider = this.defaultProvider,
  ): Promise<boolean> {
    if (provider === 'arvancloud') {
      return this.deleteFromArvanCloud(key);
    }
    throw new Error(`Provider ${provider} not implemented`);
  }

  /**
   * Get cache headers for content
   */
  getCacheHeaders(isPublic: boolean = true, maxAge?: number): Record<string, string> {
    const ttl = maxAge || this.arvancloudConfig.cacheTTL;

    return {
      'Cache-Control': isPublic
        ? `public, max-age=${ttl}, s-maxage=${ttl}`
        : `private, max-age=${ttl}`,
      'Expires': new Date(Date.now() + ttl * 1000).toUTCString(),
      'X-CDN-Cache': 'HIT',
    };
  }

  /**
   * Upload file to ArvanCloud storage
   */
  private async uploadToArvanCloud(
    buffer: Buffer,
    options: UploadOptions,
  ): Promise<UploadResult> {
    const { apiKey, endpoint, bucketName, publicUrl } = this.arvancloudConfig;
    const key = this.generateFileKey(options.fileName);
    const url = `${endpoint}/buckets/${bucketName}/objects/${key}`;

    try {
      const response = await this.makeHttpRequest(url, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': options.contentType,
          'Content-Length': buffer.length.toString(),
          'x-amz-acl': options.isPublic ? 'public-read' : 'private',
          'Cache-Control': options.cacheControl || this.getCacheHeaders(options.isPublic ?? true)['Cache-Control'],
          ...(options.metadata && this.formatMetadataHeaders(options.metadata)),
        },
        body: buffer,
      });

      const cdnUrl = `${publicUrl}/${key}`;

      this.logger.log(`File uploaded successfully to ArvanCloud: ${key}`);

      return {
        url: cdnUrl,
        cdnUrl,
        key,
        size: buffer.length,
        etag: response.headers['etag'],
      };
    } catch (error) {
      this.logger.error(`Failed to upload to ArvanCloud: ${error.message}`, error.stack);
      throw new Error(`CDN upload failed: ${error.message}`);
    }
  }

  /**
   * Generate signed URL for ArvanCloud private content
   */
  private generateArvanCloudSignedUrl(
    key: string,
    options: SignedUrlOptions,
  ): string {
    const { publicUrl, apiKey, signedUrlExpiry } = this.arvancloudConfig;
    const expiresIn = options.expiresIn || signedUrlExpiry;
    const expires = Math.floor(Date.now() / 1000) + expiresIn;

    // Generate signature using HMAC-SHA256
    const stringToSign = `${key}\n${expires}`;
    const signature = crypto
      .createHmac('sha256', apiKey)
      .update(stringToSign)
      .digest('hex');

    // Build signed URL with query parameters
    const baseUrl = `${publicUrl}/${key}`;
    const params = new URLSearchParams({
      expires: expires.toString(),
      signature,
    });

    if (options.contentType) {
      params.append('response-content-type', options.contentType);
    }

    if (options.contentDisposition) {
      params.append('response-content-disposition', options.contentDisposition);
    }

    return `${baseUrl}?${params.toString()}`;
  }

  /**
   * Purge ArvanCloud cache
   */
  private async purgeArvanCloudCache(options: PurgeOptions): Promise<PurgeResult> {
    const { apiKey, endpoint, bucketName } = this.arvancloudConfig;
    const url = `${endpoint}/buckets/${bucketName}/purge`;

    try {
      const body: any = {};

      if (options.purgeAll) {
        body.purge_all = true;
      } else if (options.urls && options.urls.length > 0) {
        body.urls = options.urls;
      } else if (options.tags && options.tags.length > 0) {
        body.tags = options.tags;
      } else {
        throw new Error('Must specify purgeAll, urls, or tags');
      }

      const response = await this.makeHttpRequest(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const result = JSON.parse(response.body);

      this.logger.log(`Cache purged successfully: ${result.purged_count || 0} items`);

      return {
        success: true,
        purgedCount: result.purged_count || 0,
      };
    } catch (error) {
      this.logger.error(`Failed to purge cache: ${error.message}`, error.stack);
      return {
        success: false,
        purgedCount: 0,
        errors: [error.message],
      };
    }
  }

  /**
   * Delete file from ArvanCloud storage
   */
  private async deleteFromArvanCloud(key: string): Promise<boolean> {
    const { apiKey, endpoint, bucketName } = this.arvancloudConfig;
    const url = `${endpoint}/buckets/${bucketName}/objects/${key}`;

    try {
      await this.makeHttpRequest(url, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });

      this.logger.log(`File deleted successfully from ArvanCloud: ${key}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to delete from ArvanCloud: ${error.message}`, error.stack);
      return false;
    }
  }

  /**
   * Generate unique file key with timestamp and random string
   */
  private generateFileKey(fileName: string): string {
    const timestamp = Date.now();
    const random = crypto.randomBytes(8).toString('hex');
    const ext = fileName.split('.').pop();
    const baseName = fileName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9]/g, '-');

    return `uploads/${timestamp}-${random}-${baseName}.${ext}`;
  }

  /**
   * Format metadata as HTTP headers
   */
  private formatMetadataHeaders(metadata: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = {};

    for (const [key, value] of Object.entries(metadata)) {
      headers[`x-amz-meta-${key}`] = value;
    }

    return headers;
  }

  /**
   * Make HTTP request (wrapper for https/http modules)
   */
  private makeHttpRequest(
    url: string,
    options: {
      method: string;
      headers: Record<string, string>;
      body?: Buffer | string;
    },
  ): Promise<{ body: string; headers: Record<string, string> }> {
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const isHttps = urlObj.protocol === 'https:';
      const client = isHttps ? https : http;

      const requestOptions = {
        method: options.method,
        headers: options.headers,
      };

      const req = client.request(url, requestOptions, (res) => {
        let body = '';

        res.on('data', (chunk) => {
          body += chunk;
        });

        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            resolve({
              body,
              headers: res.headers as Record<string, string>,
            });
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${body}`));
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      if (options.body) {
        req.write(options.body);
      }

      req.end();
    });
  }

  /**
   * Get optimized image URL with format conversion
   * Supports automatic format optimization (requirement 16.4)
   */
  getOptimizedImageUrl(
    key: string,
    options: ImageOptimizationOptions = {},
    provider: CDNProvider = this.defaultProvider,
  ): string {
    const { publicUrl } = this.arvancloudConfig;
    const params = new URLSearchParams();

    if (options.width) {
      params.append('w', options.width.toString());
    }
    if (options.height) {
      params.append('h', options.height.toString());
    }
    if (options.quality) {
      params.append('q', options.quality.toString());
    }
    if (options.format && options.format !== 'original') {
      params.append('f', options.format);
    }
    if (options.fit) {
      params.append('fit', options.fit);
    }

    const baseUrl = `${publicUrl}/${key}`;
    const queryString = params.toString();

    return queryString ? `${baseUrl}?${queryString}` : baseUrl;
  }

  /**
   * Get adaptive streaming URL for video content
   * Supports adaptive bitrate streaming (requirement 16.5)
   */
  getStreamingUrl(
    key: string,
    quality: 'auto' | '1080p' | '720p' | '480p' = 'auto',
    provider: CDNProvider = this.defaultProvider,
  ): string {
    const { publicUrl } = this.arvancloudConfig;

    if (quality === 'auto') {
      // Return HLS master playlist URL for adaptive streaming
      return `${publicUrl}/${key}/master.m3u8`;
    }

    // Return specific quality variant
    const qualityMap: Record<string, string> = {
      '1080p': '1080',
      '720p': '720',
      '480p': '480',
    };

    return `${publicUrl}/${key}/${qualityMap[quality]}p.m3u8`;
  }

  /**
   * Purge content item from CDN cache (requirement 16.7)
   * Must purge within 5 minutes of deletion
   */
  async purgeContentItem(
    contentKey: string,
    provider: CDNProvider = this.defaultProvider,
  ): Promise<PurgeResult> {
    const { publicUrl } = this.arvancloudConfig;
    const fullUrl = `${publicUrl}/${contentKey}`;

    this.logger.log(`Purging content item from CDN: ${contentKey}`);

    return this.purgeCache({ urls: [fullUrl] }, provider);
  }

  /**
   * Purge multiple content items from CDN cache
   */
  async purgeContentItems(
    contentKeys: string[],
    provider: CDNProvider = this.defaultProvider,
  ): Promise<PurgeResult> {
    const { publicUrl } = this.arvancloudConfig;
    const urls = contentKeys.map((key) => `${publicUrl}/${key}`);

    this.logger.log(`Purging ${contentKeys.length} content items from CDN`);

    return this.purgeCache({ urls }, provider);
  }

  /**
   * Generate cache tags for content (for tag-based purging)
   */
  generateCacheTags(options: CacheTagOptions): string[] {
    const tags: string[] = [];

    if (options.userId) {
      tags.push(`user:${options.userId}`);
    }
    if (options.contentId) {
      tags.push(`content:${options.contentId}`);
    }
    if (options.contentType) {
      tags.push(`type:${options.contentType}`);
    }
    if (options.tags) {
      options.tags.forEach((tag) => tags.push(`tag:${tag}`));
    }

    return tags;
  }

  /**
   * Purge all content for a user (tag-based purge)
   */
  async purgeUserContent(
    userId: string,
    provider: CDNProvider = this.defaultProvider,
  ): Promise<PurgeResult> {
    this.logger.log(`Purging all CDN content for user: ${userId}`);

    return this.purgeCache({ tags: [`user:${userId}`] }, provider);
  }

  /**
   * Get CDN statistics (requirement 23.3)
   * Returns mock stats - actual implementation would query ArvanCloud API
   */
  async getCDNStats(
    provider: CDNProvider = this.defaultProvider,
  ): Promise<CDNStats> {
    // In production, this would make an API call to ArvanCloud
    // to fetch real statistics
    this.logger.debug('Fetching CDN statistics');

    // Return placeholder stats for now
    // Real implementation would use ArvanCloud's analytics API
    return {
      cacheHitRate: 0.95,
      bandwidthBytes: 0,
      requestsTotal: 0,
      requestsHit: 0,
      requestsMiss: 0,
    };
  }

  /**
   * Check if file size is within limits
   */
  isFileSizeAllowed(size: number, provider: CDNProvider = this.defaultProvider): boolean {
    return size <= this.arvancloudConfig.maxFileSize;
  }

  /**
   * Get the default cache TTL (7 days for content items - requirement 16.6)
   */
  getDefaultCacheTTL(): number {
    return this.arvancloudConfig.cacheTTL;
  }
}
