import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ImportJob, ImportJobDocument, ImportedItem, ImportError } from '../schemas/import-job.schema';

/**
 * ImportJob Service
 *
 * Manages bulk import job lifecycle: creation, progress tracking, and status updates.
 *
 * Requirements:
 * - 4.1: Bulk import accessible to Growth/Enterprise tier
 * - 4.8: Track import progress and display percentage completed
 */
@Injectable()
export class ImportJobService {
  constructor(
    @InjectModel(ImportJob.name)
    private readonly importJobModel: Model<ImportJobDocument>,
  ) {}

  /**
   * Create a new import job
   */
  async createImportJob(
    userId: string,
    source: 'instagram' | 'youtube' | 'tiktok',
    sourceUsername: string,
    options: {
      contentTypes: string[];
      dateRange?: { start: Date; end: Date };
      maxItems?: number;
      includeCarousels?: boolean;
    },
    server: 'iran' | 'foreign' = 'iran',
  ): Promise<ImportJobDocument> {
    const job = new this.importJobModel({
      userId: new Types.ObjectId(userId),
      source,
      sourceUsername,
      options: {
        contentTypes: options.contentTypes,
        dateRange: options.dateRange,
        maxItems: options.maxItems,
        includeCarousels: options.includeCarousels ?? true,
      },
      status: 'pending',
      progress: { total: 0, completed: 0, failed: 0 },
      items: [],
      errors: [],
      server,
    });

    return job.save();
  }

  /**
   * Retrieve an import job by ID
   */
  async getImportJob(jobId: string): Promise<ImportJobDocument> {
    const job = await this.importJobModel.findById(jobId).exec();
    if (!job) {
      throw new NotFoundException(`Import job ${jobId} not found`);
    }
    return job;
  }

  /**
   * List all import jobs for a user
   */
  async listImportJobs(
    userId: string,
    status?: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled',
  ): Promise<ImportJobDocument[]> {
    const filter: Record<string, unknown> = { userId: new Types.ObjectId(userId) };
    if (status) {
      filter.status = status;
    }
    return this.importJobModel.find(filter).sort({ createdAt: -1 }).exec();
  }

  /**
   * Update job status and optionally set timestamps
   */
  async updateStatus(
    jobId: string,
    status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled',
  ): Promise<ImportJobDocument> {
    const update: Record<string, unknown> = { status };

    if (status === 'processing') {
      update.startedAt = new Date();
    } else if (status === 'completed' || status === 'failed' || status === 'cancelled') {
      update.completedAt = new Date();
    }

    const job = await this.importJobModel.findByIdAndUpdate(jobId, { $set: update }, { new: true }).exec();

    if (!job) {
      throw new NotFoundException(`Import job ${jobId} not found`);
    }
    return job;
  }

  /**
   * Update progress counters and optionally the current item being processed
   */
  async updateProgress(
    jobId: string,
    progress: { total?: number; completed?: number; failed?: number; currentItem?: string },
  ): Promise<ImportJobDocument> {
    const update: Record<string, unknown> = {};

    if (progress.total !== undefined) update['progress.total'] = progress.total;
    if (progress.completed !== undefined) update['progress.completed'] = progress.completed;
    if (progress.failed !== undefined) update['progress.failed'] = progress.failed;
    if (progress.currentItem !== undefined) update['progress.currentItem'] = progress.currentItem;

    const job = await this.importJobModel.findByIdAndUpdate(jobId, { $set: update }, { new: true }).exec();

    if (!job) {
      throw new NotFoundException(`Import job ${jobId} not found`);
    }
    return job;
  }

  /**
   * Add an item to the job's items array
   */
  async addItem(jobId: string, item: Omit<ImportedItem, 'status'> & { status?: ImportedItem['status'] }): Promise<ImportJobDocument> {
    const job = await this.importJobModel
      .findByIdAndUpdate(
        jobId,
        {
          $push: {
            items: {
              sourceId: item.sourceId,
              sourceUrl: item.sourceUrl,
              contentId: item.contentId,
              status: item.status ?? 'pending',
              error: item.error,
            },
          },
        },
        { new: true },
      )
      .exec();

    if (!job) {
      throw new NotFoundException(`Import job ${jobId} not found`);
    }
    return job;
  }

  /**
   * Update the status of a specific item within the job
   */
  async updateItemStatus(
    jobId: string,
    sourceId: string,
    status: ImportedItem['status'],
    contentId?: string,
    error?: string,
  ): Promise<ImportJobDocument> {
    const update: Record<string, unknown> = {
      'items.$.status': status,
    };
    if (contentId) update['items.$.contentId'] = new Types.ObjectId(contentId);
    if (error) update['items.$.error'] = error;

    const job = await this.importJobModel
      .findOneAndUpdate({ _id: new Types.ObjectId(jobId), 'items.sourceId': sourceId }, { $set: update }, { new: true })
      .exec();

    if (!job) {
      throw new NotFoundException(`Import job ${jobId} or item ${sourceId} not found`);
    }
    return job;
  }

  /**
   * Record an error for the import job
   */
  async addError(jobId: string, error: Omit<ImportError, 'timestamp'>): Promise<ImportJobDocument> {
    const job = await this.importJobModel
      .findByIdAndUpdate(
        jobId,
        {
          $push: {
            errors: {
              item: error.item,
              error: error.error,
              timestamp: new Date(),
            },
          },
        },
        { new: true },
      )
      .exec();

    if (!job) {
      throw new NotFoundException(`Import job ${jobId} not found`);
    }
    return job;
  }

  /**
   * Cancel an in-progress import job
   */
  async cancelImportJob(jobId: string): Promise<ImportJobDocument> {
    return this.updateStatus(jobId, 'cancelled');
  }

  /**
   * Calculate the progress percentage for a job
   */
  getProgressPercentage(job: ImportJob): number {
    const { total, completed, failed } = job.progress;
    if (total === 0) return 0;
    return Math.round(((completed + failed) / total) * 100);
  }
}
