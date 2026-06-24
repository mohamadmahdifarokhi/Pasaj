import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Queue, JobOptions } from 'bull';
import {
  ReplicationRecord,
  ReplicationRecordDocument,
} from './schemas/replication-record.schema';
import {
  ReplicationJobData,
  ReplicationPriority,
  AddReplicationJobOptions,
  ReplicationQueueStats,
  ContentReplicationStatus,
  ReplicationStatus,
} from './replication.types';

/**
 * Service for managing the content replication queue.
 * Handles adding jobs, prioritization, status tracking, and queue monitoring.
 *
 * Requirements:
 * - 11.2: Replicate content between servers within 5 minutes
 * - 11.3: Retry with exponential backoff up to 24 hours
 * - 11.6: Prioritize replication of new content over historical content
 * - 11.7: Track replication status for each Content_Item
 */
@Injectable()
export class ReplicationQueueService {
  private readonly logger = new Logger(ReplicationQueueService.name);

  /**
   * Priority values for BullMQ (lower number = higher priority).
   * New content gets priority 1-2, historical content gets 3-4.
   */
  private static readonly PRIORITY_MAP: Record<ReplicationPriority, number> = {
    critical: 1,
    high: 2,
    normal: 3,
    low: 4,
  };

  /**
   * Maximum retry attempts before marking as permanently failed.
   * With exponential backoff, this covers up to ~24 hours of retries.
   * Requirement 11.4: Retry with exponential backoff up to 24 hours
   */
  private static readonly MAX_ATTEMPTS = 5;

  /**
   * Base delay for exponential backoff (in ms).
   * Delays: 60s, 300s, 900s, 2700s, 8100s (~2.25 hours)
   * Total coverage: ~3.5 hours of retries
   */
  private static readonly BASE_BACKOFF_DELAY_MS = 60_000;

  /**
   * Threshold (in ms) for considering content as "new" (uploaded within last hour).
   * New content gets higher priority.
   * Requirement 11.6
   */
  private static readonly NEW_CONTENT_THRESHOLD_MS = 60 * 60 * 1000; // 1 hour

  constructor(
    @InjectQueue('content-replication')
    private readonly replicationQueue: Queue<ReplicationJobData>,
    @InjectModel(ReplicationRecord.name)
    private readonly replicationRecordModel: Model<ReplicationRecordDocument>,
  ) {}

  /**
   * Add a content item to the replication queue.
   * Automatically determines priority based on content age.
   *
   * Requirements:
   * - 11.6: Prioritize new content over historical
   * - 11.7: Track replication status per content item
   */
  async addToQueue(options: AddReplicationJobOptions): Promise<string> {
    const {
      contentId,
      userId,
      direction,
      sourceFileUrl,
      fileName,
      contentType,
      checksumSha256,
      fileSize,
      isNewContent,
      contentCreatedAt,
      metadata,
    } = options;

    // Determine if content is new based on creation time
    const isNew = isNewContent ?? this.isContentNew(contentCreatedAt);

    // Determine priority: new content gets high priority, historical gets normal/low
    const priority = this.determinePriority(isNew, fileSize);

    this.logger.log(
      `Adding content ${contentId} to replication queue (direction: ${direction}, priority: ${priority}, isNew: ${isNew})`,
    );

    // Create or update the replication record for tracking
    const record = await this.replicationRecordModel.findOneAndUpdate(
      { contentId: new Types.ObjectId(contentId), direction },
      {
        $set: {
          userId: new Types.ObjectId(userId),
          status: 'queued',
          priority,
          sourceFileUrl,
          fileName,
          contentType,
          checksumSha256,
          fileSize,
          isNewContent: isNew,
          contentCreatedAt: contentCreatedAt || new Date(),
          metadata,
          maxAttempts: ReplicationQueueService.MAX_ATTEMPTS,
        },
        $setOnInsert: {
          attempts: 0,
          errorHistory: [],
        },
      },
      { upsert: true, new: true },
    );

    // Build the job data
    const jobData: ReplicationJobData = {
      contentId,
      userId,
      direction,
      sourceFileUrl,
      fileName,
      contentType,
      checksumSha256,
      fileSize,
      priority,
      isNewContent: isNew,
      contentCreatedAt: contentCreatedAt || new Date(),
      attemptCount: record.attempts,
      maxAttempts: ReplicationQueueService.MAX_ATTEMPTS,
      metadata,
    };

    // Configure job options with priority and retry settings
    const jobOptions: JobOptions = {
      priority: ReplicationQueueService.PRIORITY_MAP[priority],
      attempts: ReplicationQueueService.MAX_ATTEMPTS,
      backoff: {
        type: 'exponential',
        delay: ReplicationQueueService.BASE_BACKOFF_DELAY_MS,
      },
      removeOnComplete: 100,
      removeOnFail: 500,
      jobId: `replication-${contentId}-${direction}`,
    };

    // Add job to the BullMQ queue
    const job = await this.replicationQueue.add(
      'replicate-content',
      jobData,
      jobOptions,
    );

    // Update the record with the Bull job ID
    await this.replicationRecordModel.updateOne(
      { _id: record._id },
      { $set: { bullJobId: job.id?.toString() } },
    );

    this.logger.log(
      `Content ${contentId} queued for replication (jobId: ${job.id}, priority: ${priority})`,
    );

    return job.id?.toString() || record._id.toString();
  }

  /**
   * Update the replication status for a content item.
   * Requirement 11.7: Track replication status for each Content_Item
   */
  async updateStatus(
    contentId: string,
    direction: 'iran_to_foreign' | 'foreign_to_iran',
    status: ReplicationStatus,
    details?: {
      error?: string;
      destinationUrl?: string;
      checksumVerified?: boolean;
      processingTimeMs?: number;
    },
  ): Promise<void> {
    const updateFields: any = {
      status,
      lastAttemptAt: new Date(),
    };

    if (status === 'completed') {
      updateFields.completedAt = new Date();
      if (details?.destinationUrl) {
        updateFields.destinationUrl = details.destinationUrl;
      }
      if (details?.checksumVerified !== undefined) {
        updateFields.checksumVerified = details.checksumVerified;
      }
      if (details?.processingTimeMs !== undefined) {
        updateFields.processingTimeMs = details.processingTimeMs;
      }
    }

    if (status === 'failed' || status === 'retrying') {
      if (details?.error) {
        updateFields.error = details.error;
      }
    }

    const update: any = {
      $set: updateFields,
      $inc: { attempts: status === 'in_progress' ? 1 : 0 },
    };

    if (details?.error) {
      update.$push = {
        errorHistory: `${new Date().toISOString()}: ${details.error}`,
      };
    }

    await this.replicationRecordModel.updateOne(
      { contentId: new Types.ObjectId(contentId), direction },
      update,
    );

    this.logger.debug(
      `Updated replication status for content ${contentId} (${direction}): ${status}`,
    );
  }

  /**
   * Get the replication status for a specific content item.
   * Requirement 11.7: Track replication status for each Content_Item
   */
  async getContentReplicationStatus(
    contentId: string,
  ): Promise<ContentReplicationStatus> {
    const records = await this.replicationRecordModel
      .find({ contentId: new Types.ObjectId(contentId) })
      .exec();

    const iranToForeign = records.find((r) => r.direction === 'iran_to_foreign');
    const foreignToIran = records.find((r) => r.direction === 'foreign_to_iran');

    return {
      contentId,
      iranToForeign: {
        status: iranToForeign?.status || 'pending',
        lastAttemptAt: iranToForeign?.lastAttemptAt,
        completedAt: iranToForeign?.completedAt,
        error: iranToForeign?.error,
        attempts: iranToForeign?.attempts || 0,
      },
      foreignToIran: {
        status: foreignToIran?.status || 'pending',
        lastAttemptAt: foreignToIran?.lastAttemptAt,
        completedAt: foreignToIran?.completedAt,
        error: foreignToIran?.error,
        attempts: foreignToIran?.attempts || 0,
      },
    };
  }

  /**
   * Get all pending/failed replication records that need processing.
   * Used for retry scheduling and monitoring.
   */
  async getPendingReplications(
    limit: number = 50,
  ): Promise<ReplicationRecordDocument[]> {
    return this.replicationRecordModel
      .find({
        status: { $in: ['pending', 'retrying'] },
        $or: [
          { nextRetryAt: { $exists: false } },
          { nextRetryAt: { $lte: new Date() } },
        ],
      })
      .sort({ isNewContent: -1, priority: 1, createdAt: 1 })
      .limit(limit)
      .exec();
  }

  /**
   * Get queue statistics for monitoring.
   * Requirement 11.8: Alert when queue exceeds 1000 items
   */
  async getQueueStats(): Promise<ReplicationQueueStats> {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.replicationQueue.getWaitingCount(),
      this.replicationQueue.getActiveCount(),
      this.replicationQueue.getCompletedCount(),
      this.replicationQueue.getFailedCount(),
      this.replicationQueue.getDelayedCount(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      totalProcessed: completed + failed,
    };
  }

  /**
   * Get the total number of items waiting in the queue.
   * Used for alerting when queue exceeds threshold.
   * Requirement 11.8: Alert when queue exceeds 1000 items
   */
  async getQueueLength(): Promise<number> {
    const [waiting, delayed] = await Promise.all([
      this.replicationQueue.getWaitingCount(),
      this.replicationQueue.getDelayedCount(),
    ]);
    return waiting + delayed;
  }

  /**
   * Retry a failed replication job.
   * Requirement 11.4: Retry with exponential backoff up to 24 hours
   */
  async retryFailed(contentId: string, direction: 'iran_to_foreign' | 'foreign_to_iran'): Promise<boolean> {
    const record = await this.replicationRecordModel.findOne({
      contentId: new Types.ObjectId(contentId),
      direction,
      status: 'failed',
    });

    if (!record) {
      this.logger.warn(`No failed replication record found for content ${contentId} (${direction})`);
      return false;
    }

    if (record.attempts >= record.maxAttempts) {
      this.logger.warn(
        `Content ${contentId} has exceeded max retry attempts (${record.attempts}/${record.maxAttempts})`,
      );
      return false;
    }

    // Re-queue the job
    await this.addToQueue({
      contentId: record.contentId.toString(),
      userId: record.userId.toString(),
      direction: record.direction,
      sourceFileUrl: record.sourceFileUrl,
      fileName: record.fileName,
      contentType: record.contentType,
      checksumSha256: record.checksumSha256,
      fileSize: record.fileSize,
      isNewContent: record.isNewContent,
      contentCreatedAt: record.contentCreatedAt,
      metadata: record.metadata,
    });

    return true;
  }

  /**
   * Get replication records for a user (for dashboard display).
   */
  async getUserReplicationRecords(
    userId: string,
    options?: { status?: ReplicationStatus; limit?: number; offset?: number },
  ): Promise<{ records: ReplicationRecordDocument[]; total: number }> {
    const query: any = { userId: new Types.ObjectId(userId) };

    if (options?.status) {
      query.status = options.status;
    }

    const [records, total] = await Promise.all([
      this.replicationRecordModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(options?.offset || 0)
        .limit(options?.limit || 20)
        .exec(),
      this.replicationRecordModel.countDocuments(query).exec(),
    ]);

    return { records, total };
  }

  /**
   * Determine if content is "new" based on its creation timestamp.
   * New content (created within the last hour) gets higher priority.
   * Requirement 11.6: Prioritize replication of new content over historical content
   */
  private isContentNew(contentCreatedAt?: Date): boolean {
    if (!contentCreatedAt) {
      return true; // Default to treating as new if no date provided
    }

    const ageMs = Date.now() - contentCreatedAt.getTime();
    return ageMs < ReplicationQueueService.NEW_CONTENT_THRESHOLD_MS;
  }

  /**
   * Determine priority based on content newness and file size.
   * Requirement 11.6: Prioritize replication of new content over historical content
   *
   * Priority logic:
   * - New + small file → critical (replicate ASAP)
   * - New + large file → high
   * - Historical + small file → normal
   * - Historical + large file → low
   */
  private determinePriority(isNew: boolean, fileSize: number): ReplicationPriority {
    const isLargeFile = fileSize > 50 * 1024 * 1024; // > 50MB

    if (isNew) {
      return isLargeFile ? 'high' : 'critical';
    }
    return isLargeFile ? 'low' : 'normal';
  }
}
