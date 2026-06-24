import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Request,
  Logger,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { InstagramImportService } from './instagram-import.service';
import { ImportBillingService } from './import-billing.service';
import { ImportJobService } from './import-job.service';
import { ImportJobDocument } from '../schemas/import-job.schema';
import { ImportBillingEstimate, ImportBillingInvoice } from './import-billing.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { InstagramSyncService } from '../scraper/instagram-sync.service';
import { RabbitMQService, QUEUES } from '../queue/rabbitmq.service';
import { SyncJob, SyncJobDocument } from '../scraper/sync-job.schema';

/**
 * Import Controller
 *
 * Exposes REST endpoints for bulk Instagram import management.
 *
 * Tasks covered:
 * - 11.5: GET /api/imports/:jobId — real-time progress
 * - 11.8: GET /api/imports/estimate — billing estimate
 * - 11.9: POST /api/imports — tier enforcement (Growth/Enterprise only)
 * - 11.10: DELETE /api/imports/:jobId — cancellation
 *
 * Requirements: 4.1, 4.6, 4.7, 4.8, 15.2, 15.3, 15.9
 */
@Controller('api/imports')
export class ImportController {
  private readonly logger = new Logger(ImportController.name);

  constructor(
    private readonly instagramImportService: InstagramImportService,
    private readonly importBillingService: ImportBillingService,
    private readonly importJobService: ImportJobService,
    private readonly instagramSyncService: InstagramSyncService,
    private readonly rabbitMQ: RabbitMQService,
    @InjectModel(SyncJob.name) private readonly syncJobModel: Model<SyncJobDocument>,
  ) {}

  /**
   * Initiate a new Instagram bulk import.
   * Only available for Growth and Enterprise tiers (requirement 4.1, task 11.9).
   *
   * POST /api/imports
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async initiateImport(
    @Body()
    body: {
      instagramUsername: string;
      contentTypes: ('posts' | 'reels' | 'stories')[];
      dateRange?: { start: string; end: string };
      maxItems?: number;
      includeCarousels?: boolean;
      subscriptionTier: 'free' | 'starter' | 'growth' | 'enterprise';
      userId: string;
    },
  ): Promise<{ jobId: string; message: string }> {
    const job = await this.instagramImportService.initiateImport(
      body.userId,
      body.instagramUsername,
      {
        contentTypes: body.contentTypes,
        dateRange: body.dateRange
          ? { start: new Date(body.dateRange.start), end: new Date(body.dateRange.end) }
          : undefined,
        maxItems: body.maxItems,
        includeCarousels: body.includeCarousels ?? true,
      },
      body.subscriptionTier,
    );

    const jobId = (job._id as { toString(): string }).toString();
    this.logger.log(`Import initiated: ${jobId} for @${body.instagramUsername}`);

    return {
      jobId,
      message: `Import job started for @${body.instagramUsername}. Track progress at /api/imports/${jobId}`,
    };
  }

  /**
   * Get the status and progress of an import job.
   * Clients can poll this endpoint for real-time progress (requirement 4.8, task 11.5).
   *
   * GET /api/imports/:jobId
   */
  @Get(':jobId')
  async getImportStatus(
    @Param('jobId') jobId: string,
  ): Promise<{
    job: Partial<ImportJobDocument>;
    progressPercentage: number;
  }> {
    const job = await this.instagramImportService.getImportStatus(jobId);
    const progressPercentage = await this.instagramImportService.getProgressPercentage(jobId);

    return {
      job: {
        _id: job._id,
        status: job.status,
        progress: job.progress,
        source: job.source,
        sourceUsername: job.sourceUsername,
        startedAt: job.startedAt,
        completedAt: job.completedAt,
        createdAt: (job as unknown as { createdAt?: Date }).createdAt,
      } as Partial<ImportJobDocument>,
      progressPercentage,
    };
  }

  /**
   * List all import jobs for a user.
   *
   * GET /api/imports?userId=...&status=...
   */
  @Get()
  async listImports(
    @Query('userId') userId: string,
    @Query('status')
    status?: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled',
  ): Promise<ImportJobDocument[]> {
    return this.instagramImportService.listImports(userId, status);
  }

  /**
   * Cancel an in-progress import job (requirement 15.9, task 11.10).
   *
   * DELETE /api/imports/:jobId
   */
  @Delete(':jobId')
  @HttpCode(HttpStatus.OK)
  async cancelImport(
    @Param('jobId') jobId: string,
  ): Promise<{ cancelled: boolean; message: string }> {
    await this.instagramImportService.cancelImport(jobId);
    this.logger.log(`Import job ${jobId} cancelled`);

    return {
      cancelled: true,
      message: `Import job ${jobId} has been cancelled`,
    };
  }

  /**
   * Get a cost estimate before starting an import (requirement 15.3, task 11.8).
   *
   * GET /api/imports/estimate?postCount=100&contentTypes=posts,reels
   */
  @Get('estimate')
  async getImportEstimate(
    @Query('postCount') postCountStr: string,
    @Query('contentTypes') contentTypesStr: string,
  ): Promise<ImportBillingEstimate> {
    const postCount = parseInt(postCountStr || '0', 10);
    const contentTypes = (contentTypesStr || 'posts').split(',') as (
      | 'posts'
      | 'reels'
      | 'stories'
    )[];

    return this.importBillingService.estimateImportCost(postCount, contentTypes);
  }

  /**
   * POST /api/api/imports/sync
   * Creates a background sync job and queues it via RabbitMQ.
   * Returns jobId immediately — frontend polls /sync/progress/:jobId for updates.
   */
  @Post('sync')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async syncInstagram(
    @Request() req: any,
    @Body() body: { instagramUsername?: string; maxPosts?: number },
  ) {
    const userId = req.user.userId || req.user._id?.toString();
    const igUsername = body.instagramUsername || req.user.instagram?.username;
    const maxPosts = Math.min(body.maxPosts || 20, 100);

    if (!igUsername) {
      return { success: false, errorCode: 'NO_USERNAME', message: 'نام کاربری اینستاگرام مشخص نشده.' };
    }

    if (!this.instagramSyncService.isConfigured) {
      return { success: false, errorCode: 'NO_API_KEY', message: 'سرویس اینستاگرام تنظیم نشده.' };
    }

    // Check wallet balance — use actual existing count for accurate estimate
    const rawCol = (this.syncJobModel as any).collection;
    const contentCol = (this.syncJobModel as any).db.collection('content');
    const existingCount = await contentCol.countDocuments({ userId: new Types.ObjectId(userId), source: 'instagram' });
    const estimate = this.instagramSyncService.estimateSyncCost(maxPosts, existingCount);
    const rawWalletCol = (this.syncJobModel as any).db.collection('wallets');
    const wallet = await rawWalletCol.findOne({ userId: new Types.ObjectId(userId) });
    const balance = wallet?.balance || 0;

    if (balance < estimate.estimatedCostIRR) {
      return {
        success: false, errorCode: 'INSUFFICIENT_BALANCE',
        message: `موجودی کیف پول کافی نیست. موجودی: ${balance.toLocaleString('fa-IR')} ریال — حداقل ${estimate.estimatedCostIRR.toLocaleString('fa-IR')} ریال نیاز است.`,
        balance, requiredBalance: estimate.estimatedCostIRR,
      };
    }

    // Check existing running job
    const existingJob = await rawCol.findOne({ userId: new Types.ObjectId(userId), status: { $in: ['queued', 'running'] } });
    if (existingJob) {
      return { success: true, jobId: existingJob._id.toString(), message: 'سینک قبلی در حال اجراست', status: existingJob.status };
    }

    // Create job
    const job = await rawCol.insertOne({
      userId: new Types.ObjectId(userId), instagramUsername: igUsername, maxPosts,
      status: 'queued', totalPosts: 0, processedPosts: 0, importedPosts: 0, updatedPosts: 0,
      skippedPosts: 0, errorPosts: 0, requestsUsed: 0, totalCostIRR: 0, progressLog: [],
      provider: this.instagramSyncService.isHikerApiConfigured ? 'hikerapi' : 'apify',
      createdAt: new Date(), updatedAt: new Date(),
    });

    const jobId = job.insertedId.toString();
    await this.rabbitMQ.publish(QUEUES.INSTAGRAM_SYNC, { jobId });
    this.logger.log(`Sync job queued: ${jobId} for @${igUsername}`);

    return { success: true, jobId, message: 'سینک شروع شد', status: 'queued', estimatedCost: estimate.estimatedCostIRR };
  }

  /** GET /api/api/imports/sync/progress/:jobId — real-time progress */
  @Get('sync/progress/:jobId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async getSyncProgress(@Param('jobId') jobId: string, @Request() req: any) {
    if (!Types.ObjectId.isValid(jobId)) return { success: false, message: 'شناسه نامعتبر' };
    const rawCol = (this.syncJobModel as any).collection;
    const job = await rawCol.findOne({ _id: new Types.ObjectId(jobId) });
    if (!job) return { success: false, message: 'جاب یافت نشد' };
    const userId = req.user.userId || req.user._id?.toString();
    if (job.userId.toString() !== userId) return { success: false, message: 'دسترسی غیرمجاز' };

    return {
      success: true, jobId, status: job.status,
      totalPosts: job.totalPosts, processedPosts: job.processedPosts,
      importedPosts: job.importedPosts, updatedPosts: job.updatedPosts,
      skippedPosts: job.skippedPosts, errorPosts: job.errorPosts,
      requestsUsed: job.requestsUsed, totalCostIRR: job.totalCostIRR,
      provider: job.provider, progressLog: (job.progressLog || []).slice(-20),
      errorMessage: job.errorMessage, startedAt: job.startedAt, completedAt: job.completedAt,
      percentage: job.totalPosts > 0 ? Math.round((job.processedPosts / job.totalPosts) * 100) : 0,
    };
  }

  /** GET /api/api/imports/sync/estimate */
  @Get('sync/estimate')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async estimateSyncCost(@Request() req: any, @Query('maxPosts') maxPostsStr?: string) {
    const userId = req.user.userId || req.user._id?.toString();
    const maxPosts = Math.min(parseInt(maxPostsStr || '20', 10), 100);
    const contentCol = (this.syncJobModel as any).db.collection('content');
    const existingCount = await contentCol.countDocuments({ userId: new Types.ObjectId(userId), source: 'instagram' });
    const estimate = this.instagramSyncService.estimateSyncCost(maxPosts, existingCount);
    return { ...estimate, existingPosts: existingCount, maxPosts, provider: this.instagramSyncService.isHikerApiConfigured ? 'HikerAPI' : 'Apify' };
  }
}
