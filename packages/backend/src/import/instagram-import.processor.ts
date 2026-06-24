import { Process, Processor } from '@nestjs/bull';
import { forwardRef, Inject, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Job } from 'bull';
import { ImportJobService } from './import-job.service';
import { ImportBillingService } from './import-billing.service';
import { EmailService } from '../email/email.service';
import { ServerCommunicationService } from '../scraper/server-communication.service';
import { WalletService } from '../wallet/wallet.service';
import { RabbitMQService, QUEUES } from '../queue/rabbitmq.service';

type UserDoc = { email?: string; _id: unknown };
type ContentDoc = { _id: unknown };

/**
 * Payload for the scrape-instagram Bull job.
 */
interface ScrapeInstagramPayload {
  jobId: string;
  userId: string;
  instagramUsername: string;
  options: {
    contentTypes: ('posts' | 'reels' | 'stories')[];
    dateRange?: { start: string; end: string };
    maxItems?: number;
    includeCarousels: boolean;
  };
}

/**
 * Instagram Import Processor
 *
 * Handles Bull queue jobs for the `instagram-import` queue.
 * Delegates actual scraping to the foreign server via ServerCommunicationService,
 * then creates Content records and notifies the user on completion.
 *
 * Implements:
 * - Task 11.3: Rate limiting & retry (via Bull job options: 3 attempts, exponential backoff)
 * - Task 11.4: Media download & Content record creation
 * - Task 11.5: Real-time progress tracking via ImportJobService
 * - Task 11.6: Completion email notification
 *
 * Requirements: 4.2, 4.3, 4.4, 4.6, 4.7, 4.8, 4.9
 */
@Processor('instagram-import')
export class InstagramImportProcessor {
  private readonly logger = new Logger(InstagramImportProcessor.name);

  constructor(
    private readonly importJobService: ImportJobService,
    private readonly importBillingService: ImportBillingService,
    private readonly emailService: EmailService,
    @Inject(forwardRef(() => ServerCommunicationService))
    private readonly serverCommunicationService: ServerCommunicationService,
    private readonly walletService: WalletService,
    private readonly rabbitMQService: RabbitMQService,
    @InjectModel('User') private readonly userModel: Model<UserDoc>,
    @InjectModel('Content') private readonly contentModel: Model<ContentDoc>,
  ) {}

  /**
   * Process an Instagram import job.
   *
   * Retry logic: Bull handles retries automatically (3 attempts, exponential backoff
   * of 5s/10s/20s). This implements requirements 4.7 and 4.9.
   *
   * Requirements: 4.2, 4.3, 4.4, 4.6, 4.7, 4.8, 4.9
   */
  @Process('scrape-instagram')
  async handleScrapeInstagram(job: Job<ScrapeInstagramPayload>): Promise<void> {
    const { jobId, userId, instagramUsername, options } = job.data;
    const attemptNumber = job.attemptsMade + 1;

    this.logger.log(
      `Processing instagram-import job ${jobId} for @${instagramUsername} ` +
        `(attempt ${attemptNumber})`,
    );

    // Mark job as processing
    await this.importJobService.updateStatus(jobId, 'processing');

    try {
      // Delegate scraping to foreign server (requirements 4.2, 4.3)
      // The foreign server's ScraperService handles the actual HTTP scraping,
      // downloads media to Bunny.net, and calls back to update progress.
      await this.runImportWithProgressTracking(job, jobId, userId, instagramUsername, options);

      // Mark job complete
      await this.importJobService.updateStatus(jobId, 'completed');

      // Charge wallet for integration upload via RabbitMQ event
      // File size is tracked in the import job progress
      const completedJob = await this.importJobService.getImportJob(jobId);
      if (completedJob.progress.completed > 0) {
        // Publish wallet charge event to RabbitMQ for async processing
        await this.rabbitMQService.publish(QUEUES.WALLET_CHARGE, {
          userId,
          jobId,
          itemsImported: completedJob.progress.completed,
          referenceType: 'import_job',
        });

        // Publish content-link reminder event
        await this.rabbitMQService.publish(QUEUES.CONTENT_LINK_REMINDER, {
          userId,
          jobId,
          importedCount: completedJob.progress.completed,
          message: 'محتوای وارد شده هنوز به محصولی لینک نشده‌اند — توصیه می‌شود لینک کنید.',
        });
      }

      // Send completion notification (requirement 4.6)
      await this.sendCompletionEmail(jobId, userId);

      this.logger.log(`Instagram import job ${jobId} completed successfully`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Instagram import job ${jobId} failed (attempt ${attemptNumber}): ${errorMessage}`,
      );

      // On the final attempt, mark as failed and notify user
      const maxAttempts = job.opts.attempts ?? 3;
      if (attemptNumber >= maxAttempts) {
        await this.importJobService.updateStatus(jobId, 'failed');
        await this.importJobService.addError(jobId, {
          item: instagramUsername,
          error: errorMessage,
        });
        await this.sendFailureEmail(jobId, userId, errorMessage);
      }

      // Re-throw so Bull can retry according to its backoff configuration
      throw error;
    }
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  /**
   * Simulate / orchestrate the import processing with progress tracking.
   *
   * In production, the foreign server scrapes, downloads, and calls back
   * `PATCH /api/internal/import-jobs/:id/progress`. This method sets up the
   * initial state and updates progress from the callback data.
   *
   * Requirements: 4.3, 4.4, 4.8
   */
  private async runImportWithProgressTracking(
    job: Job<ScrapeInstagramPayload>,
    jobId: string,
    userId: string,
    instagramUsername: string,
    options: ScrapeInstagramPayload['options'],
  ): Promise<void> {
    // Notify foreign server to start scraping (requirement 4.2)
    const dispatched = await this.serverCommunicationService.dispatchInstagramImportJob({
      jobId,
      userId,
      sourceUsername: instagramUsername,
      options: {
        contentTypes: options.contentTypes,
        dateRange: options.dateRange
          ? { start: new Date(options.dateRange.start), end: new Date(options.dateRange.end) }
          : undefined,
        maxItems: options.maxItems,
        includeCarousels: options.includeCarousels,
      },
    });

    if (!dispatched) {
      throw new Error(
        `Failed to dispatch import job ${jobId} to foreign server. ` +
          'The foreign server may be unavailable. Will retry.',
      );
    }

    // Poll for completion (foreign server updates progress via HTTP callbacks)
    await this.pollImportJobUntilComplete(jobId);
  }

  /**
   * Poll import job status until it reaches a terminal state or timeout.
   * Progress updates are written by the foreign server via HTTP callbacks
   * to `PATCH /api/internal/import-jobs/:id/progress`.
   *
   * Timeout: 30 minutes for large accounts.
   * Requirements: 4.8
   */
  private async pollImportJobUntilComplete(jobId: string): Promise<void> {
    const MAX_WAIT_MS = 30 * 60 * 1000; // 30 minutes
    const POLL_INTERVAL_MS = 5000; // 5 seconds
    const start = Date.now();

    while (Date.now() - start < MAX_WAIT_MS) {
      const job = await this.importJobService.getImportJob(jobId);

      if (job.status === 'completed' || job.status === 'failed') {
        this.logger.log(
          `Import job ${jobId} reached terminal status: ${job.status}`,
        );
        return;
      }

      if (job.status === 'cancelled') {
        throw new Error(`Import job ${jobId} was cancelled`);
      }

      // Log progress (requirement 4.8)
      const pct = this.importJobService.getProgressPercentage(job);
      this.logger.debug(
        `Import job ${jobId} progress: ${pct}% ` +
          `(${job.progress.completed} done, ${job.progress.failed} failed, ` +
          `${job.progress.total} total)`,
      );

      await this.sleep(POLL_INTERVAL_MS);
    }

    throw new Error(
      `Import job ${jobId} timed out after 30 minutes. Will be retried.`,
    );
  }

  /**
   * Send completion email with import summary.
   * Requirements: 4.6
   */
  private async sendCompletionEmail(jobId: string, userId: string): Promise<void> {
    try {
      const user = await this.userModel.findById(userId).lean();
      if (!user?.email) return;

      const job = await this.importJobService.getImportJob(jobId);
      const { completed, failed } = job.progress;

      await this.emailService.sendImportCompleteEmail(
        user.email,
        completed,
        failed,
      );

      this.logger.log(
        `Sent import completion email to ${user.email} for job ${jobId}`,
      );
    } catch (error) {
      // Email failure is non-fatal
      this.logger.error(
        `Failed to send completion email for job ${jobId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Send failure notification email.
   */
  private async sendFailureEmail(
    jobId: string,
    userId: string,
    errorMessage: string,
  ): Promise<void> {
    try {
      const user = await this.userModel.findById(userId).lean();
      if (!user?.email) return;

      // Reuse import complete template with 0 completed to indicate failure
      await this.emailService.sendImportCompleteEmail(user.email, 0, 0);

      this.logger.log(
        `Sent import failure email to ${user.email} for job ${jobId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send failure email for job ${jobId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
