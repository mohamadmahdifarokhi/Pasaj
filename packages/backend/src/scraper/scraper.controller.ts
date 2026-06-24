import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Headers,
  Patch,
  UnauthorizedException,
  Logger,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperService } from './scraper.service';
import { ServerCommunicationService } from './server-communication.service';
import { ImportJobService } from '../import/import-job.service';
import {
  ContentSyncPayload,
  ReplicationJob,
  ReplicationResult,
} from './scraper.types';

/**
 * Internal controller for server-to-server communication.
 * Handles content sync and replication job endpoints.
 * These endpoints are only accessible with the internal API key.
 * Requirements: 11.1, 11.2
 */
@Controller('api/internal')
export class ScraperController {
  private readonly logger = new Logger(ScraperController.name);

  constructor(
    private readonly scraperService: ScraperService,
    private readonly serverCommunicationService: ServerCommunicationService,
    private readonly configService: ConfigService,
    private readonly importJobService: ImportJobService,
  ) {}

  /**
   * Receive content sync payload from Iran server.
   * Foreign server stores the content in Bunny.net CDN.
   */
  @Post('content/sync')
  @HttpCode(HttpStatus.OK)
  async receiveContentSync(
    @Headers('x-internal-api-key') apiKey: string,
    @Body() payload: ContentSyncPayload,
  ): Promise<{ success: boolean; message: string }> {
    this.validateInternalApiKey(apiKey);

    this.logger.log(
      `Received content sync request for content ${payload.contentId}`,
    );

    const success = await this.scraperService.replicateContentFromIran(payload);

    return {
      success,
      message: success
        ? `Content ${payload.contentId} replicated successfully`
        : `Failed to replicate content ${payload.contentId}`,
    };
  }

  /**
   * Receive a replication job from Iran server.
   * Foreign server processes the job and uploads to Bunny.net.
   */
  @Post('replication/jobs')
  @HttpCode(HttpStatus.ACCEPTED)
  async receiveReplicationJob(
    @Headers('x-internal-api-key') apiKey: string,
    @Body() job: ReplicationJob,
  ): Promise<{ accepted: boolean; jobId: string }> {
    this.validateInternalApiKey(apiKey);

    this.logger.log(
      `Received replication job for content ${job.contentId}`,
    );

    // Process asynchronously - don't block the response
    this.scraperService.processReplicationJob(job).catch((error) => {
      this.logger.error(
        `Async replication job failed for content ${job.contentId}: ${error.message}`,
      );
    });

    return {
      accepted: true,
      jobId: job.contentId,
    };
  }

  /**
   * Receive replication completion notification from foreign server.
   * Iran server updates content record with Bunny.net URL.
   */
  @Post('replication/complete')
  @HttpCode(HttpStatus.OK)
  async receiveReplicationComplete(
    @Headers('x-internal-api-key') apiKey: string,
    @Body() result: ReplicationResult,
  ): Promise<{ received: boolean }> {
    this.validateInternalApiKey(apiKey);

    this.logger.log(
      `Received replication completion for content ${result.contentId}: ${result.success ? 'success' : 'failed'}`,
    );

    // In a full implementation, this would update the content record
    // with the Bunny.net URL and replication status

    return { received: true };
  }

  /**
   * Get pending replication jobs (polled by foreign server).
   */
  @Get('replication/jobs/pending')
  async getPendingJobs(
    @Headers('x-internal-api-key') apiKey: string,
  ): Promise<ReplicationJob[]> {
    this.validateInternalApiKey(apiKey);

    // In a full implementation, this would query the database
    // for pending replication jobs
    return [];
  }

  /**
   * Update import job progress (called by foreign server).
   * Requirements: 4.8 - Real-time progress tracking
   */
  @Patch('import-jobs/:jobId/progress')
  @HttpCode(HttpStatus.OK)
  async updateImportJobProgress(
    @Headers('x-internal-api-key') apiKey: string,
    @Param('jobId') jobId: string,
    @Body() progress: { completed: number; failed: number; currentItem?: string },
  ): Promise<{ updated: boolean }> {
    this.validateInternalApiKey(apiKey);

    this.logger.log(
      `Import job ${jobId} progress: ${progress.completed} completed, ${progress.failed} failed`,
    );

    await this.importJobService.updateProgress(jobId, {
      completed: progress.completed,
      failed: progress.failed,
      currentItem: progress.currentItem,
    });

    return { updated: true };
  }

  /**
   * Mark import job as completed (called by foreign server).
   * Requirements: 4.6, 4.8
   */
  @Post('import-jobs/:jobId/complete')
  @HttpCode(HttpStatus.OK)
  async completeImportJob(
    @Headers('x-internal-api-key') apiKey: string,
    @Param('jobId') jobId: string,
    @Body() summary: { total: number; completed: number; failed: number },
  ): Promise<{ updated: boolean }> {
    this.validateInternalApiKey(apiKey);

    this.logger.log(
      `Import job ${jobId} completed: ${summary.completed}/${summary.total} items`,
    );

    // Update final progress counts
    await this.importJobService.updateProgress(jobId, {
      total: summary.total,
      completed: summary.completed,
      failed: summary.failed,
    });

    // Mark job as completed
    await this.importJobService.updateStatus(jobId, 'completed');

    return { updated: true };
  }

  /**
   * Mark import job as failed (called by foreign server).
   */
  @Post('import-jobs/:jobId/fail')
  @HttpCode(HttpStatus.OK)
  async failImportJob(
    @Headers('x-internal-api-key') apiKey: string,
    @Param('jobId') jobId: string,
    @Body() body: { error: string },
  ): Promise<{ updated: boolean }> {
    this.validateInternalApiKey(apiKey);

    this.logger.error(
      `Import job ${jobId} failed: ${body.error}`,
    );

    await this.importJobService.updateStatus(jobId, 'failed');
    await this.importJobService.addError(jobId, {
      item: jobId,
      error: body.error,
    });

    return { updated: true };
  }

  /**
   * Receive an Instagram import job from the Iran server (foreign server endpoint).
   * Processes the job asynchronously using ScraperService.
   * Requirements: 4.2, 4.3
   */
  @Post('import-jobs/instagram')
  @HttpCode(HttpStatus.ACCEPTED)
  async receiveInstagramImportJob(
    @Headers('x-internal-api-key') apiKey: string,
    @Body() payload: {
      jobId: string;
      userId: string;
      sourceUsername: string;
      options: {
        contentTypes: ('posts' | 'reels' | 'stories')[];
        dateRange?: { start: string; end: string };
        maxItems?: number;
        includeCarousels: boolean;
      };
    },
  ): Promise<{ accepted: boolean; jobId: string }> {
    this.validateInternalApiKey(apiKey);

    this.logger.log(
      `Received Instagram import job ${payload.jobId} for @${payload.sourceUsername}`,
    );

    // Process asynchronously — scraping may take minutes
    this.scraperService
      .scrapeAndProcessInstagramAccount({
        id: payload.jobId,
        userId: payload.userId,
        source: 'instagram',
        sourceUsername: payload.sourceUsername,
        options: {
          contentTypes: payload.options.contentTypes,
          dateRange: payload.options.dateRange
            ? {
                start: new Date(payload.options.dateRange.start),
                end: new Date(payload.options.dateRange.end),
              }
            : undefined,
          maxItems: payload.options.maxItems,
          includeCarousels: payload.options.includeCarousels,
        },
        status: 'processing',
        progress: { total: 0, completed: 0, failed: 0 },
        items: [],
        errors: [],
        server: 'foreign',
        createdAt: new Date(),
      })
      .catch((error) => {
        this.logger.error(
          `Instagram import job ${payload.jobId} failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      });

    return { accepted: true, jobId: payload.jobId };
  }

  /**
   * Health check endpoint for server-to-server communication
   */
  @Get('health')
  getHealth(): { status: string; server: string; timestamp: string } {
    return {
      status: 'ok',
      server: this.configService.get<string>('SERVER_ROLE') || 'unknown',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Validate the internal API key from request headers
   */
  private validateInternalApiKey(apiKey: string): void {
    const expectedKey =
      this.configService.get<string>('INTERNAL_API_KEY') || '';

    if (!expectedKey) {
      this.logger.warn('INTERNAL_API_KEY is not configured');
      return; // Allow in development if not configured
    }

    if (!apiKey || apiKey !== expectedKey) {
      throw new UnauthorizedException('Invalid internal API key');
    }
  }
}
