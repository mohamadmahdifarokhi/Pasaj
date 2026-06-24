import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { BunnyNetService } from './bunnynet.service';
import { ServerCommunicationService } from './server-communication.service';
import { InstagramImportScraperService } from './instagram-import-scraper.service';
import {
  ImportJob,
  ImportOptions,
  ImportedItem,
  ReplicationJob,
  ReplicationResult,
  ContentSyncPayload,
} from './scraper.types';

/**
 * Core scraper service for the foreign server.
 * Handles content replication from foreign server to Iran server,
 * Instagram content scraping, and Bunny.net CDN integration.
 * Requirements: 11.1, 11.2
 */
@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);

  // Rate limiting: max 200 requests per hour per account
  private readonly maxRequestsPerHour = 200;
  private readonly requestCounts = new Map<string, { count: number; resetAt: Date }>();

  constructor(
    private readonly bunnyNetService: BunnyNetService,
    private readonly serverCommunicationService: ServerCommunicationService,
    private readonly configService: ConfigService,
    private readonly instagramImportScraper: InstagramImportScraperService,
  ) {}

  /**
   * Process a replication job: download content and upload to Bunny.net,
   * then notify the Iran server.
   * Requirements: 11.1, 11.2
   */
  async processReplicationJob(job: ReplicationJob): Promise<ReplicationResult> {
    this.logger.log(
      `Processing replication job for content ${job.contentId}`,
    );

    try {
      // Download the file from the source URL
      const fileName = this.extractFileName(job.fileUrl, job.fileName);
      const uploadResult = await this.bunnyNetService.downloadAndUpload(
        job.fileUrl,
        fileName,
        job.contentType,
        'replicated',
      );

      // Verify checksum integrity (requirement 11.5)
      const checksumVerified =
        uploadResult.checksumSha256.toLowerCase() ===
        job.checksumSha256.toLowerCase();

      if (!checksumVerified) {
        this.logger.warn(
          `Checksum mismatch for content ${job.contentId}: ` +
            `expected ${job.checksumSha256}, got ${uploadResult.checksumSha256}`,
        );
      }

      const result: ReplicationResult = {
        success: true,
        contentId: job.contentId,
        bunnyNetUrl: uploadResult.cdnUrl,
        checksumVerified,
      };

      // Notify Iran server of completion
      await this.serverCommunicationService.notifyReplicationComplete(result);

      this.logger.log(
        `Replication job completed for content ${job.contentId}: ${uploadResult.cdnUrl}`,
      );

      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      this.logger.error(
        `Replication job failed for content ${job.contentId}: ${errorMessage}`,
      );

      const result: ReplicationResult = {
        success: false,
        contentId: job.contentId,
        checksumVerified: false,
        error: errorMessage,
      };

      // Notify Iran server of failure
      await this.serverCommunicationService.notifyReplicationComplete(result);

      return result;
    }
  }

  /**
   * Scrape an Instagram account and process all media for a given import job.
   * This is the main entry point for bulk Instagram imports.
   *
   * Flow:
   * 1. Use InstagramImportScraperService to fetch posts/reels/stories
   * 2. Download each media file and upload to Bunny.net CDN
   * 3. Report progress back to Iran server
   *
   * Requirements: 4.2, 4.3
   */
  async scrapeAndProcessInstagramAccount(job: ImportJob): Promise<void> {
    this.logger.log(
      `Scraping Instagram account @${job.sourceUsername} for import job ${job.id}`,
    );

    // Scrape the account
    const scrapeResult = await this.instagramImportScraper.scrapeAccount(
      job.sourceUsername,
      {
        contentTypes: job.options.contentTypes as ('posts' | 'reels' | 'stories')[],
        dateRange: job.options.dateRange,
        maxItems: job.options.maxItems,
        includeCarousels: job.options.includeCarousels,
      },
    );

    // Build the items list from scraped media
    const allMedia = [
      ...scrapeResult.posts,
      ...scrapeResult.reels,
      ...scrapeResult.stories,
    ];

    // Update total count on Iran server
    await this.serverCommunicationService.updateImportJobProgress(job.id, {
      completed: 0,
      failed: 0,
      currentItem: undefined,
    });

    // Process each scraped item
    const processedItems: ImportedItem[] = [];
    let completed = 0;
    let failed = 0;

    for (const media of allMedia) {
      // Check rate limit
      if (!this.checkRateLimit(job.sourceUsername)) {
        this.logger.warn(
          `Rate limit reached for @${job.sourceUsername}, pausing...`,
        );
        await this.sleep(60000);
      }

      try {
        // Download and upload the primary media URL
        const primaryUrl = media.mediaUrls[0];
        if (!primaryUrl) {
          failed++;
          continue;
        }

        const fileName = this.extractFileName(primaryUrl, `${media.sourceId}`);
        const contentType = this.detectContentType(primaryUrl);

        const uploadResult = await this.bunnyNetService.downloadAndUpload(
          primaryUrl,
          fileName,
          contentType,
          `imports/${job.sourceUsername}`,
        );

        processedItems.push({
          sourceId: media.sourceId,
          sourceUrl: media.sourceUrl,
          status: 'completed',
          bunnyNetUrl: uploadResult.cdnUrl,
          checksumSha256: uploadResult.checksumSha256,
        });

        completed++;

        // Update progress every 10 items
        if ((completed + failed) % 10 === 0) {
          await this.serverCommunicationService.updateImportJobProgress(job.id, {
            completed,
            failed,
            currentItem: media.sourceId,
          });
        }
      } catch (error) {
        failed++;
        processedItems.push({
          sourceId: media.sourceId,
          sourceUrl: media.sourceUrl,
          status: 'failed',
          error: error instanceof Error ? error.message : String(error),
        });

        this.logger.error(
          `Failed to process media ${media.sourceId}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    // Report any scraping errors
    if (scrapeResult.errors.length > 0) {
      this.logger.warn(
        `Scraping errors for @${job.sourceUsername}: ${scrapeResult.errors.join('; ')}`,
      );
    }

    // Notify Iran server of completion
    await this.serverCommunicationService.completeImportJob(job.id, {
      total: allMedia.length,
      completed,
      failed,
    });

    this.logger.log(
      `Instagram import job ${job.id} completed: ${completed} succeeded, ${failed} failed`,
    );
  }

  /**
   * Process an import job: scrape Instagram content and upload to Bunny.net,
   * then sync metadata back to Iran server.
   * Requirements: 4.2, 4.3, 4.4, 11.1
   */
  async processImportJob(job: ImportJob): Promise<void> {
    this.logger.log(
      `Processing import job ${job.id} for @${job.sourceUsername}`,
    );

    const processedItems: ImportedItem[] = [];
    let completed = 0;
    let failed = 0;

    for (const item of job.items) {
      // Check rate limit before processing each item
      if (!this.checkRateLimit(job.sourceUsername)) {
        this.logger.warn(
          `Rate limit reached for @${job.sourceUsername}, pausing...`,
        );
        // Wait for rate limit window to reset (exponential backoff)
        await this.sleep(60000);
      }

      try {
        const processedItem = await this.processImportItem(
          item,
          job.sourceUsername,
        );
        processedItems.push(processedItem);

        if (processedItem.status === 'completed') {
          completed++;
        } else {
          failed++;
        }

        // Update progress on Iran server every 10 items
        if ((completed + failed) % 10 === 0) {
          await this.serverCommunicationService.updateImportJobProgress(
            job.id,
            {
              completed,
              failed,
              currentItem: item.sourceId,
            },
          );
        }
      } catch (error) {
        failed++;
        this.logger.error(
          `Failed to process import item ${item.sourceId}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    // Notify Iran server of completion
    await this.serverCommunicationService.completeImportJob(job.id, {
      total: job.items.length,
      completed,
      failed,
    });

    this.logger.log(
      `Import job ${job.id} completed: ${completed} succeeded, ${failed} failed`,
    );
  }

  /**
   * Process a single import item: download media and upload to Bunny.net
   */
  private async processImportItem(
    item: ImportedItem,
    sourceUsername: string,
  ): Promise<ImportedItem> {
    this.logger.debug(`Processing import item ${item.sourceId}`);

    try {
      const fileName = this.extractFileName(item.sourceUrl, item.sourceId);
      const contentType = this.detectContentType(item.sourceUrl);

      const uploadResult = await this.bunnyNetService.downloadAndUpload(
        item.sourceUrl,
        fileName,
        contentType,
        `imports/${sourceUsername}`,
      );

      return {
        ...item,
        status: 'completed',
        bunnyNetUrl: uploadResult.cdnUrl,
        checksumSha256: uploadResult.checksumSha256,
      };
    } catch (error) {
      return {
        ...item,
        status: 'failed',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Replicate content from Iran server to Bunny.net CDN.
   * Called when Iran server pushes content to foreign server.
   * Requirements: 11.1, 11.2
   */
  async replicateContentFromIran(payload: ContentSyncPayload): Promise<boolean> {
    this.logger.log(
      `Replicating content ${payload.contentId} from Iran server to Bunny.net`,
    );

    try {
      const fileName = this.extractFileName(
        payload.bunnyNetUrl,
        `${payload.contentId}.${this.getExtensionFromUrl(payload.bunnyNetUrl)}`,
      );

      const uploadResult = await this.bunnyNetService.downloadAndUpload(
        payload.bunnyNetUrl,
        fileName,
        this.detectContentType(payload.bunnyNetUrl),
        'replicated',
      );

      // Verify checksum
      const checksumVerified =
        uploadResult.checksumSha256.toLowerCase() ===
        payload.checksumSha256.toLowerCase();

      if (!checksumVerified) {
        this.logger.warn(
          `Checksum mismatch during replication of content ${payload.contentId}`,
        );
      }

      this.logger.log(
        `Content ${payload.contentId} replicated to Bunny.net: ${uploadResult.cdnUrl}`,
      );

      return checksumVerified;
    } catch (error) {
      this.logger.error(
        `Failed to replicate content ${payload.contentId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }

  /**
   * Poll Iran server for pending replication jobs and process them.
   * This is the main polling loop for the foreign server.
   */
  async pollAndProcessJobs(): Promise<void> {
    this.logger.debug('Polling Iran server for pending replication jobs');

    const isIranAvailable =
      await this.serverCommunicationService.isIranServerAvailable();

    if (!isIranAvailable) {
      this.logger.warn('Iran server is not available, skipping job poll');
      return;
    }

    const jobs =
      await this.serverCommunicationService.fetchPendingJobs();

    if (jobs.length === 0) {
      this.logger.debug('No pending replication jobs');
      return;
    }

    this.logger.log(`Found ${jobs.length} pending replication jobs`);

    // Process jobs in order of priority (high > normal > low)
    const sortedJobs = jobs.sort((a, b) => {
      const priorityOrder = { high: 0, normal: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

    for (const job of sortedJobs) {
      await this.processReplicationJob(job);
    }
  }

  /**
   * Calculate SHA-256 checksum for a buffer
   */
  calculateChecksum(buffer: Buffer): string {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }

  /**
   * Check rate limit for a given account
   * Max 200 requests per hour per account (requirement 4.7)
   */
  private checkRateLimit(accountId: string): boolean {
    const now = new Date();
    const entry = this.requestCounts.get(accountId);

    if (!entry || entry.resetAt <= now) {
      // Reset or initialize counter
      this.requestCounts.set(accountId, {
        count: 1,
        resetAt: new Date(now.getTime() + 3600000), // 1 hour
      });
      return true;
    }

    if (entry.count >= this.maxRequestsPerHour) {
      return false;
    }

    entry.count++;
    return true;
  }

  /**
   * Extract a clean file name from a URL
   */
  private extractFileName(url: string, fallback: string): string {
    try {
      const urlObj = new URL(url);
      const pathParts = urlObj.pathname.split('/');
      const lastPart = pathParts[pathParts.length - 1];
      if (lastPart && lastPart.includes('.')) {
        return lastPart;
      }
    } catch {
      // URL parsing failed, use fallback
    }
    return fallback;
  }

  /**
   * Get file extension from URL
   */
  private getExtensionFromUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      const pathParts = urlObj.pathname.split('.');
      if (pathParts.length > 1) {
        return pathParts[pathParts.length - 1].split('?')[0];
      }
    } catch {
      // ignore
    }
    return 'bin';
  }

  /**
   * Detect content type from URL extension
   */
  private detectContentType(url: string): string {
    const ext = this.getExtensionFromUrl(url).toLowerCase();
    const mimeTypes: Record<string, string> = {
      mp4: 'video/mp4',
      mov: 'video/quicktime',
      avi: 'video/x-msvideo',
      webm: 'video/webm',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      gif: 'image/gif',
      hevc: 'video/hevc',
    };
    return mimeTypes[ext] || 'application/octet-stream';
  }

  /**
   * Sleep for a given number of milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
