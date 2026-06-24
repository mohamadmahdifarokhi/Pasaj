import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ProcessingJobDocument = ProcessingJob & Document;

/**
 * Processing Job Schema
 *
 * Tracks video processing jobs in the database
 *
 * Requirements:
 * - 12.8: Track processing status in database
 * - 4.9: Retry up to 3 times with exponential backoff
 */
@Schema({ collection: 'processing_jobs', timestamps: true })
export class ProcessingJob {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Content', required: true })
  contentId: Types.ObjectId;

  @Prop({ required: true })
  jobId: string; // BullMQ job ID

  @Prop({ required: true, enum: ['video-compression', 'thumbnail-generation', 'metadata-extraction', 'bulk-import'] })
  jobType: 'video-compression' | 'thumbnail-generation' | 'metadata-extraction' | 'bulk-import';

  @Prop({ required: true, enum: ['queued', 'processing', 'completed', 'failed', 'retrying'], default: 'queued' })
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'retrying';

  @Prop({ type: Object })
  jobData?: Record<string, any>;

  @Prop({ type: Object })
  result?: Record<string, any>;

  @Prop()
  error?: string;

  @Prop({ type: [String], default: [] })
  errorHistory: string[];

  @Prop({ default: 0 })
  attempts: number;

  @Prop({ default: 3 })
  maxAttempts: number;

  @Prop()
  startedAt?: Date;

  @Prop()
  completedAt?: Date;

  @Prop()
  failedAt?: Date;

  @Prop()
  nextRetryAt?: Date;

  @Prop({ type: Object })
  processingMetrics?: {
    queueTime?: number; // Time spent in queue (ms)
    processingTime?: number; // Time spent processing (ms)
    totalTime?: number; // Total time from queue to completion (ms)
    originalSize?: number; // Original file size (bytes)
    compressedSize?: number; // Compressed file size (bytes)
    compressionRatio?: number; // Compression ratio (%)
  };
}

export const ProcessingJobSchema = SchemaFactory.createForClass(ProcessingJob);

// Indexes for efficient queries
ProcessingJobSchema.index({ userId: 1 });
ProcessingJobSchema.index({ contentId: 1 });
ProcessingJobSchema.index({ jobId: 1 }, { unique: true });
ProcessingJobSchema.index({ status: 1 });
ProcessingJobSchema.index({ userId: 1, status: 1 });
ProcessingJobSchema.index({ createdAt: -1 });
ProcessingJobSchema.index({ nextRetryAt: 1 }, { sparse: true });
