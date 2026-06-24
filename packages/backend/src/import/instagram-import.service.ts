import { Injectable, Logger, ForbiddenException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { ImportJobService } from './import-job.service';
import { ImportJobDocument } from '../schemas/import-job.schema';

/**
 * Instagram Import Service (Iran Server)
 *
 * Orchestrates bulk Instagram imports from the Iran server side:
 * 1. Validates tier access (Growth/Enterprise only)
 * 2. Creates an ImportJob record for tracking
 * 3. Enqueues the job for processing (either locally or via foreign server)
 * 4. Provides status retrieval and cancellation
 *
 * The actual scraping is performed by the foreign server's ScraperService
 * (via the instagram-import queue), which calls back to update progress.
 *
 * Requirements: 4.1, 4.2, 4.3, 4.8
 */
@Injectable()
export class InstagramImportService {
  private readonly logger = new Logger(InstagramImportService.name);

  constructor(
    private readonly importJobService: ImportJobService,
    @InjectQueue('instagram-import') private readonly importQueue: Queue,
  ) {}

  /**
   * Initiate a bulk Instagram import for a verified account.
   *
   * Creates an ImportJob record and enqueues it for processing.
   * The job will be picked up by the InstagramImportProcessor which
   * delegates to the foreign server's ScraperService.
   *
   * Requirements: 4.1, 4.2, 4.8
   *
   * @param userId - The authenticated user's ID
   * @param instagramUsername - Instagram username to import from
   * @param options - Import options (content types, date range, max items)
   * @param subscriptionTier - User's current subscription tier
   * @returns The created ImportJob document
   */
  async initiateImport(
    userId: string,
    instagramUsername: string,
    options: {
      contentTypes: ('posts' | 'reels' | 'stories')[];
      dateRange?: { start: Date; end: Date };
      maxItems?: number;
      includeCarousels?: boolean;
    },
    subscriptionTier: 'free' | 'starter' | 'growth' | 'enterprise',
  ): Promise<ImportJobDocument> {
    // Requirement 4.1: Only Growth and Enterprise tiers can use bulk import
    if (subscriptionTier !== 'growth' && subscriptionTier !== 'enterprise') {
      throw new ForbiddenException(
        'Bulk import is only available for Growth and Enterprise subscription tiers.',
      );
    }

    this.logger.log(
      `Initiating Instagram import for @${instagramUsername} by user ${userId}`,
    );

    // Create the import job record
    const job = await this.importJobService.createImportJob(
      userId,
      'instagram',
      instagramUsername,
      {
        contentTypes: options.contentTypes,
        dateRange: options.dateRange,
        maxItems: options.maxItems,
        includeCarousels: options.includeCarousels ?? true,
      },
      'foreign', // Instagram scraping runs on the foreign server
    );

    const jobId = (job._id as { toString(): string }).toString();

    // Enqueue the import job for processing
    await this.importQueue.add(
      'scrape-instagram',
      {
        jobId,
        userId,
        instagramUsername,
        options: {
          contentTypes: options.contentTypes,
          dateRange: options.dateRange,
          maxItems: options.maxItems,
          includeCarousels: options.includeCarousels ?? true,
        },
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000, // 5s, 10s, 20s
        },
        removeOnComplete: false,
        removeOnFail: false,
      },
    );

    this.logger.log(
      `Import job ${jobId} created and enqueued for @${instagramUsername}`,
    );

    return job;
  }

  /**
   * Get the current status and progress of an import job.
   *
   * Requirements: 4.8
   *
   * @param jobId - The import job ID
   * @returns The ImportJob document with current progress
   */
  async getImportStatus(jobId: string): Promise<ImportJobDocument> {
    return this.importJobService.getImportJob(jobId);
  }

  /**
   * List all import jobs for a user.
   *
   * @param userId - The user's ID
   * @param status - Optional status filter
   * @returns Array of ImportJob documents
   */
  async listImports(
    userId: string,
    status?: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled',
  ): Promise<ImportJobDocument[]> {
    return this.importJobService.listImportJobs(userId, status);
  }

  /**
   * Cancel an in-progress import job.
   *
   * Requirements: 15.9
   *
   * @param jobId - The import job ID to cancel
   * @returns The updated ImportJob document
   */
  async cancelImport(jobId: string): Promise<ImportJobDocument> {
    this.logger.log(`Cancelling import job ${jobId}`);

    // Remove from queue if still pending
    const bullJob = await this.importQueue.getJob(jobId);
    if (bullJob) {
      const state = await bullJob.getState();
      if (state === 'waiting' || state === 'delayed') {
        await bullJob.remove();
        this.logger.log(`Removed import job ${jobId} from queue`);
      }
    }

    return this.importJobService.cancelImportJob(jobId);
  }

  /**
   * Calculate the progress percentage for an import job.
   *
   * @param jobId - The import job ID
   * @returns Progress percentage (0-100)
   */
  async getProgressPercentage(jobId: string): Promise<number> {
    const job = await this.importJobService.getImportJob(jobId);
    return this.importJobService.getProgressPercentage(job);
  }
}
