import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import axios from 'axios';
import { Content, ContentDocument } from '../schemas/content.schema';

/**
 * MediaDownloadService
 *
 * Downloads media files from Instagram CDN and stores them locally.
 * This ensures:
 * - URLs never expire
 * - No dependency on Instagram CDN
 * - Faster loading (local/national storage)
 * - Works even if Instagram is blocked
 *
 * Storage path: /app/uploads/{userId}/{hash}.{ext}
 * Served at: /api/uploads/{userId}/{hash}.{ext}
 */
@Injectable()
export class MediaDownloadService {
  private readonly logger = new Logger(MediaDownloadService.name);
  private readonly uploadDir: string;

  constructor(
    @InjectModel(Content.name) private readonly contentModel: Model<ContentDocument>,
    private readonly config: ConfigService,
  ) {
    this.uploadDir = this.config.get<string>('UPLOAD_DIR') || '/app/uploads';
    // Ensure upload directory exists
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  /**
   * Download all media for a user's content and store locally.
   * Updates DB with local URLs.
   */
  async downloadAllForUser(userId: string): Promise<{
    processed: number;
    downloaded: number;
    failed: number;
    skipped: number;
  }> {
    this.logger.log(`Starting media download for user ${userId}`);

    const col = (this.contentModel as any).collection;
    const docs = await col.find({
      userId: new Types.ObjectId(userId),
      status: 'ready',
    }).toArray();

    let processed = 0, downloaded = 0, failed = 0, skipped = 0;

    for (const doc of docs) {
      processed++;
      const thumbnail = doc.media?.thumbnail || '';
      const original = doc.media?.original?.url || doc.media?.original?.cdnUrl || '';

      // Skip if already local
      if (thumbnail.startsWith('/api/uploads/') || thumbnail.startsWith('http://localhost')) {
        if (!thumbnail.includes('media-proxy')) {
          skipped++;
          continue;
        }
      }

      try {
        // Extract real URL from proxy URL
        const realThumbUrl = this.extractRealUrl(thumbnail);
        const realOrigUrl = this.extractRealUrl(original);
        const realVideoUrl = this.extractRealUrl(doc.sourceMetadata?.videoUrl || '');

        // Download thumbnail
        let localThumb = '';
        if (realThumbUrl) {
          localThumb = await this.downloadFile(realThumbUrl, userId, doc._id.toString(), 'thumb');
        }

        // Download original (if different from thumbnail)
        let localOrig = localThumb;
        if (realOrigUrl && realOrigUrl !== realThumbUrl) {
          localOrig = await this.downloadFile(
            realOrigUrl,
            userId,
            doc._id.toString(),
            'orig',
            doc.type === 'video' ? 'mp4' : undefined,
          );
        }

        // Download the playable video (sourceMetadata.videoUrl), if present and
        // not already covered by the original download.
        let localVideo = '';
        if (realVideoUrl && realVideoUrl !== realOrigUrl && realVideoUrl !== realThumbUrl) {
          localVideo = await this.downloadFile(realVideoUrl, userId, doc._id.toString(), 'video', 'mp4');
        } else if (realVideoUrl && realVideoUrl === realOrigUrl) {
          localVideo = localOrig;
        }

        if (localThumb || localOrig || localVideo) {
          // Update DB
          const update: any = { updatedAt: new Date() };
          if (localThumb) update['media.thumbnail'] = localThumb;
          if (localOrig) {
            update['media.original.url'] = localOrig;
            update['media.original.cdnUrl'] = localOrig;
          }
          if (localVideo) {
            update['sourceMetadata.videoUrl'] = localVideo;
            // For videos, the original should point to the playable file.
            if (doc.type === 'video') {
              update['media.original.url'] = localVideo;
              update['media.original.cdnUrl'] = localVideo;
            }
          }

          await col.updateOne({ _id: doc._id }, { $set: update });
          downloaded++;
          this.logger.debug(`Downloaded media for content ${doc._id}`);
        } else {
          failed++;
        }
      } catch (err: any) {
        this.logger.warn(`Failed to download media for ${doc._id}: ${err.message}`);
        failed++;
      }
    }

    this.logger.log(
      `Media download complete for user ${userId}: ${downloaded} downloaded, ${skipped} skipped, ${failed} failed`,
    );

    return { processed, downloaded, failed, skipped };
  }

  /**
   * Download a single file and return local URL.
   */
  private async downloadFile(
    url: string,
    userId: string,
    contentId: string,
    suffix: string,
    forceExt?: string,
  ): Promise<string> {
    if (!url || url === 'undefined') return '';

    // Create user directory
    const userDir = path.join(this.uploadDir, userId);
    if (!fs.existsSync(userDir)) {
      fs.mkdirSync(userDir, { recursive: true });
    }

    // Generate filename from URL hash
    const hash = crypto.createHash('md5').update(url).digest('hex').slice(0, 12);
    const ext = forceExt || this.getExtension(url);
    const filename = `${contentId.slice(-8)}_${suffix}_${hash}.${ext}`;
    const filepath = path.join(userDir, filename);

    // Skip if already downloaded
    if (fs.existsSync(filepath) && fs.statSync(filepath).size > 0) {
      return `/api/uploads/${userId}/${filename}`;
    }

    // Download
    const response = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 30000,
      headers: {
        'Referer': 'https://www.instagram.com/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    if (response.status !== 200 || !response.data) {
      throw new Error(`HTTP ${response.status}`);
    }

    // Save file
    fs.writeFileSync(filepath, Buffer.from(response.data));

    const size = fs.statSync(filepath).size;
    this.logger.debug(`Saved ${filename} (${(size / 1024).toFixed(0)} KB)`);

    return `/api/uploads/${userId}/${filename}`;
  }

  /**
   * Extract real URL from proxy URL.
   * Input: http://localhost:3001/api/media-proxy?url=https%3A%2F%2Fcdn...
   * Output: https://cdn...
   */
  private extractRealUrl(proxyUrl: string): string {
    if (!proxyUrl) return '';
    if (proxyUrl.includes('media-proxy')) {
      const match = proxyUrl.match(/[?&]url=([^&]+)/);
      if (match) return decodeURIComponent(match[1]);
    }
    // Already a direct URL
    if (proxyUrl.startsWith('https://') || proxyUrl.startsWith('http://')) {
      return proxyUrl;
    }
    return '';
  }

  /**
   * Get file extension from URL.
   */
  private getExtension(url: string): string {
    const urlPath = url.split('?')[0];
    if (urlPath.includes('.mp4')) return 'mp4';
    if (urlPath.includes('.webm')) return 'webm';
    if (urlPath.includes('.png')) return 'png';
    if (urlPath.includes('.webp')) return 'webp';
    return 'jpg';
  }

  /**
   * Get storage stats.
   */
  async getStorageStats(userId: string): Promise<{
    totalFiles: number;
    totalSizeBytes: number;
    totalSizeMB: number;
  }> {
    const userDir = path.join(this.uploadDir, userId);
    if (!fs.existsSync(userDir)) {
      return { totalFiles: 0, totalSizeBytes: 0, totalSizeMB: 0 };
    }

    const files = fs.readdirSync(userDir);
    let totalSize = 0;
    for (const file of files) {
      const stat = fs.statSync(path.join(userDir, file));
      totalSize += stat.size;
    }

    return {
      totalFiles: files.length,
      totalSizeBytes: totalSize,
      totalSizeMB: Math.round((totalSize / 1024 / 1024) * 100) / 100,
    };
  }
}
