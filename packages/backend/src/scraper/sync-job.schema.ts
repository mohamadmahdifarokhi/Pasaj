import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type SyncJobDocument = SyncJob & Document;

@Schema({ collection: 'sync_jobs', timestamps: true })
export class SyncJob {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true })
  instagramUsername: string;

  @Prop({ required: true, enum: ['queued', 'running', 'completed', 'failed'], default: 'queued' })
  status: 'queued' | 'running' | 'completed' | 'failed';

  @Prop({ required: true, default: 0 })
  maxPosts: number;

  @Prop({ default: 0 })
  totalPosts: number;

  @Prop({ default: 0 })
  processedPosts: number;

  @Prop({ default: 0 })
  importedPosts: number;

  @Prop({ default: 0 })
  updatedPosts: number;

  @Prop({ default: 0 })
  skippedPosts: number;

  @Prop({ default: 0 })
  errorPosts: number;

  @Prop({ default: 0 })
  requestsUsed: number;

  @Prop({ default: 0 })
  totalCostIRR: number;

  @Prop({ type: [{ postId: String, title: String, action: String, cost: Number, requests: Number, timestamp: Date }], default: [] })
  progressLog: Array<{
    postId: string;
    title: string;
    action: 'imported' | 'updated' | 'skipped' | 'error';
    cost: number;
    requests: number;
    timestamp: Date;
  }>;

  @Prop()
  errorMessage?: string;

  @Prop({ default: 'apify' })
  provider: string;

  @Prop()
  startedAt?: Date;

  @Prop()
  completedAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

export const SyncJobSchema = SchemaFactory.createForClass(SyncJob);
SyncJobSchema.index({ userId: 1, status: 1 });
SyncJobSchema.index({ createdAt: -1 });
