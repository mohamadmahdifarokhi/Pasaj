import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as https from 'https';
import * as http from 'http';
import { BunnyNetUploadResult } from './scraper.types';

/**
 * Service for Bunny.net CDN integration on the foreign server.
 * Handles file uploads, downloads, and deletions for international content delivery.
 * Requirements: 11.1, 11.2, 16.1
 */
@Injectable()
export class BunnyNetService {
  private readonly logger = new Logger(BunnyNetService.name);

  private readonly apiKey: string;
  private readonly storageZoneName: string;
  private readonly storageZonePassword: string;
  private readonly region: string;
  private readonly publicUrl: string;
  private readonly pullZoneId: string;

  // Bunny.net storage API base URLs by region
  private readonly storageApiUrls: Record<string, string> = {
    de: 'https://storage.bunnycdn.com',
    ny: 'https://ny.storage.bunnycdn.com',
    la: 'https://la.storage.bunnycdn.com',
    sg: 'https://sg.storage.bunnycdn.com',
    syd: 'https://syd.storage.bunnycdn.com',
    uk: 'https://uk.storage.bunnycdn.com',
    se: 'https://se.storage.bunnycdn.com',
    br: 'https://br.storage.bunnycdn.com',
    jh: 'https://jh.storage.bunnycdn.com',
  };

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('BUNNYNET_API_KEY') || '';
    this.storageZoneName =
      this.configService.get<string>('BUNNYNET_STORAGE_ZONE') ||
      'pasaj-international';
    this.storageZonePassword =
      this.configService.get<string>('BUNNYNET_STORAGE_ZONE_PASSWORD') || '';
    this.region =
      this.configService.get<string>('BUNNYNET_REGION') || 'de';
    this.publicUrl =
      this.configService.get<string>('BUNNYNET_PUBLIC_URL') || '';
    this.pullZoneId =
      this.configService.get<string>('BUNNYNET_PULL_ZONE_ID') || '';
  }

  /**
   * Upload a file buffer to Bunny.net storage
   */
  async uploadFile(
    buffer: Buffer,
    fileName: string,
    contentType: string,
    directory: string = 'uploads',
  ): Promise<BunnyNetUploadResult> {
    const key = this.generateFileKey(fileName, directory);
    const storageApiUrl = this.storageApiUrls[this.region] || this.storageApiUrls['de'];
    const url = `${storageApiUrl}/${this.storageZoneName}/${key}`;

    const checksumSha256 = crypto
      .createHash('sha256')
      .update(buffer)
      .digest('hex');

    try {
      await this.makeHttpRequest(url, {
        method: 'PUT',
        headers: {
          AccessKey: this.storageZonePassword,
          'Content-Type': contentType,
          'Content-Length': buffer.length.toString(),
          Checksum: checksumSha256.toUpperCase(),
        },
        body: buffer,
      });

      const cdnUrl = `${this.publicUrl}/${key}`;

      this.logger.log(`File uploaded to Bunny.net: ${key}`);

      return {
        url: cdnUrl,
        cdnUrl,
        key,
        size: buffer.length,
        checksumSha256,
      };
    } catch (error) {
      this.logger.error(
        `Failed to upload to Bunny.net: ${error.message}`,
        error.stack,
      );
      throw new Error(`Bunny.net upload failed: ${error.message}`);
    }
  }

  /**
   * Download a file from a URL and upload it to Bunny.net
   */
  async downloadAndUpload(
    sourceUrl: string,
    fileName: string,
    contentType: string,
    directory: string = 'uploads',
  ): Promise<BunnyNetUploadResult> {
    this.logger.log(`Downloading from ${sourceUrl} for Bunny.net upload`);

    const buffer = await this.downloadFile(sourceUrl);
    return this.uploadFile(buffer, fileName, contentType, directory);
  }

  /**
   * Delete a file from Bunny.net storage
   */
  async deleteFile(key: string): Promise<boolean> {
    const storageApiUrl = this.storageApiUrls[this.region] || this.storageApiUrls['de'];
    const url = `${storageApiUrl}/${this.storageZoneName}/${key}`;

    try {
      await this.makeHttpRequest(url, {
        method: 'DELETE',
        headers: {
          AccessKey: this.storageZonePassword,
        },
      });

      this.logger.log(`File deleted from Bunny.net: ${key}`);
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to delete from Bunny.net: ${error.message}`,
        error.stack,
      );
      return false;
    }
  }

  /**
   * Purge a URL from Bunny.net CDN cache
   */
  async purgeUrl(cdnUrl: string): Promise<boolean> {
    const url = `https://api.bunny.net/purge?url=${encodeURIComponent(cdnUrl)}`;

    try {
      await this.makeHttpRequest(url, {
        method: 'POST',
        headers: {
          AccessKey: this.apiKey,
          'Content-Type': 'application/json',
        },
      });

      this.logger.log(`Purged Bunny.net CDN cache for: ${cdnUrl}`);
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to purge Bunny.net cache: ${error.message}`,
        error.stack,
      );
      return false;
    }
  }

  /**
   * Purge entire pull zone cache
   */
  async purgePullZone(): Promise<boolean> {
    if (!this.pullZoneId) {
      this.logger.warn('No pull zone ID configured for Bunny.net cache purge');
      return false;
    }

    const url = `https://api.bunny.net/pullzone/${this.pullZoneId}/purgeCache`;

    try {
      await this.makeHttpRequest(url, {
        method: 'POST',
        headers: {
          AccessKey: this.apiKey,
          'Content-Type': 'application/json',
        },
      });

      this.logger.log(`Purged entire Bunny.net pull zone: ${this.pullZoneId}`);
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to purge Bunny.net pull zone: ${error.message}`,
        error.stack,
      );
      return false;
    }
  }

  /**
   * Get the public CDN URL for a file key
   */
  getPublicUrl(key: string): string {
    return `${this.publicUrl}/${key}`;
  }

  /**
   * Verify file integrity using SHA-256 checksum
   */
  verifyChecksum(buffer: Buffer, expectedChecksum: string): boolean {
    const actualChecksum = crypto
      .createHash('sha256')
      .update(buffer)
      .digest('hex');
    return actualChecksum.toLowerCase() === expectedChecksum.toLowerCase();
  }

  /**
   * Generate a unique file key with timestamp and random string
   */
  private generateFileKey(fileName: string, directory: string): string {
    const timestamp = Date.now();
    const random = crypto.randomBytes(8).toString('hex');
    const ext = fileName.split('.').pop() || 'bin';
    const baseName = fileName
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9]/g, '-')
      .substring(0, 50);

    return `${directory}/${timestamp}-${random}-${baseName}.${ext}`;
  }

  /**
   * Download a file from a URL into a buffer
   */
  private downloadFile(url: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const isHttps = urlObj.protocol === 'https:';
      const client = isHttps ? https : http;

      const chunks: Buffer[] = [];

      const req = client.get(url, (res) => {
        if (
          res.statusCode &&
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location
        ) {
          // Handle redirects
          this.downloadFile(res.headers.location)
            .then(resolve)
            .catch(reject);
          return;
        }

        if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`HTTP ${res.statusCode} downloading file`));
          return;
        }

        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('error', reject);
      });

      req.on('error', reject);
      req.setTimeout(60000, () => {
        req.destroy();
        reject(new Error('Download timeout after 60 seconds'));
      });
    });
  }

  /**
   * Make an HTTP/HTTPS request
   */
  private makeHttpRequest(
    url: string,
    options: {
      method: string;
      headers: Record<string, string>;
      body?: Buffer | string;
    },
  ): Promise<{ body: string; headers: Record<string, string>; statusCode: number }> {
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const isHttps = urlObj.protocol === 'https:';
      const client = isHttps ? https : http;

      const req = client.request(url, { method: options.method, headers: options.headers }, (res) => {
        let body = '';

        res.on('data', (chunk) => {
          body += chunk;
        });

        res.on('end', () => {
          const statusCode = res.statusCode || 0;
          if (statusCode >= 200 && statusCode < 300) {
            resolve({
              body,
              headers: res.headers as Record<string, string>,
              statusCode,
            });
          } else {
            reject(new Error(`HTTP ${statusCode}: ${body}`));
          }
        });
      });

      req.on('error', reject);

      req.setTimeout(30000, () => {
        req.destroy();
        reject(new Error('Request timeout after 30 seconds'));
      });

      if (options.body) {
        req.write(options.body);
      }

      req.end();
    });
  }
}
