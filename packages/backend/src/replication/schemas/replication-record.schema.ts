import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ReplicationRecordDocument = ReplicationRecord & Document;

/**
 * Schema for tracking replication status per content item.
 * Each record represents the replication state of a single content item
 * in a specific direction (Iran→Foreign or Foreign→Iran).
 *
 * Requirements:
 * - 11.7: Track replication status for each Content_Item
 * - 11.6: Prioritize replication of new content over historical content
 * - 11.4: Retry with exponential backoff up to 24 hours
 */
@Schema({ collection: 'replication_records', timestamps: true })
export class ReplicationRecord {
  @Prop({ type: Types.ObjectId, ref: 'Content', required: true })
  contentId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({
    required: true,
    enum: ['iran_to_foreign', 'foreign_to_iran'],
  })
  direction: 'iran_to_foreign' | 'foreign_to_iran';

  @Prop({
    required: true,
    enum: ['pending', 'queued', 'in_progress', 'completed', 'failed', 'retrying'],
    default: 'pending',
  })
  status: 'pending' | 'queued' | 'in_progress' | 'completed' | 'failed' | 'retrying';

  @Prop({
    required: true,
    enum: ['critical', 'high', 'normal', 'low'],
    default: 'normal',
  })
  priority: 'critical' | 'high' | 'normal' | 'low';

  @Prop({ required: true })
  sourceFileUrl: string;

  @Prop({ required: true })
  fileName: string;

  @Prop({ required: true })
  contentType: string;

  @Prop({ required: true })
  checksumSha256: string;

  @Prop({ required: true })
  fileSize: number;

  @Prop()
  destinationUrl?: string;

  @Prop({ default: false })
  isNewContent: boolean;

  @Prop()
  contentCreatedAt?: Date;

  @Prop({ default: 0 })
  attempts: number;

  @Prop({ default: 5 })
  maxAttempts: number;

  @Prop()
  lastAttemptAt?: Date;

  @Prop()
  completedAt?: Date;

  @Prop()
  error?: string;

  @Prop({ type: [String], default: [] })
  errorHistory: string[];

  @Prop()
  nextRetryAt?: Date;

  @Prop()
  processingTimeMs?: number;

  @Prop({ default: false })
  checksumVerified: boolean;

  @Prop({ type: String })
  bullJobId?: string;

  @Prop({
    type: {
      title: { type: String },
      type: { type: String, enum: ['video', 'image'] },
      originalSource: { type: String, enum: ['upload', 'instagram', 'scrape'] },
    },
  })
  metadata?: {
    title?: string;
    type?: 'video' | 'image';
    originalSource?: 'upload' | 'instagram' | 'scrape';
  };
}

export const ReplicationRecordSchema = SchemaFactory.createForClass(ReplicationRecord);

// Indexes for efficient querying
ReplicationRecordSchema.index({ contentId: 1, direction: 1 }, { unique: true });
ReplicationRecordSchema.index({ status: 1 });
ReplicationRecordSchema.index({ userId: 1 });
ReplicationRecordSchema.index({ priority: 1, createdAt: 1 });
ReplicationRecordSchema.index({ status: 1, nextRetryAt: 1 });
ReplicationRecordSchema.index({ isNewContent: -1, createdAt: -1 });
