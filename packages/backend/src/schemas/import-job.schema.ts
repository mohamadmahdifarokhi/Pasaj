import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ImportJobDocument = ImportJob & Document;

/**
 * Imported Item Sub-Schema
 * Tracks the status of each individual item within a bulk import job
 */
@Schema({ _id: false })
export class ImportedItem {
  @Prop({ required: true })
  sourceId: string;

  @Prop({ required: true })
  sourceUrl: string;

  @Prop({ type: Types.ObjectId, ref: 'Content' })
  contentId?: Types.ObjectId;

  @Prop({
    required: true,
    enum: ['pending', 'downloading', 'processing', 'completed', 'failed'],
    default: 'pending',
  })
  status: 'pending' | 'downloading' | 'processing' | 'completed' | 'failed';

  @Prop()
  error?: string;
}

export const ImportedItemSchema = SchemaFactory.createForClass(ImportedItem);

/**
 * Import Error Sub-Schema
 * Records errors encountered during the import process
 */
@Schema({ _id: false })
export class ImportError {
  @Prop({ required: true })
  item: string;

  @Prop({ required: true })
  error: string;

  @Prop({ required: true, default: () => new Date() })
  timestamp: Date;
}

export const ImportErrorSchema = SchemaFactory.createForClass(ImportError);

/**
 * Import Job Schema
 *
 * Tracks bulk import jobs from external sources (Instagram, YouTube, TikTok).
 * Stores source, options, status, and per-item progress for the entire import.
 *
 * Requirements:
 * - 4.1: Bulk import accessible to Growth/Enterprise tier
 * - 4.8: Track import progress and display percentage completed
 */
@Schema({ collection: 'import_jobs', timestamps: true })
export class ImportJob {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, enum: ['instagram', 'youtube', 'tiktok'] })
  source: 'instagram' | 'youtube' | 'tiktok';

  @Prop({ required: true })
  sourceUsername: string;

  @Prop({
    type: {
      contentTypes: { type: [String], default: ['posts'] },
      dateRange: {
        type: {
          start: { type: Date },
          end: { type: Date },
        },
      },
      maxItems: { type: Number },
      includeCarousels: { type: Boolean, default: true },
    },
    required: true,
  })
  options: {
    contentTypes: string[];
    dateRange?: { start: Date; end: Date };
    maxItems?: number;
    includeCarousels: boolean;
  };

  @Prop({
    required: true,
    enum: ['pending', 'processing', 'completed', 'failed', 'cancelled'],
    default: 'pending',
  })
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';

  @Prop({
    type: {
      total: { type: Number, default: 0 },
      completed: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      currentItem: { type: String },
    },
    required: true,
    default: () => ({ total: 0, completed: 0, failed: 0 }),
  })
  progress: {
    total: number;
    completed: number;
    failed: number;
    currentItem?: string;
  };

  @Prop({ type: [ImportedItemSchema], default: [] })
  items: ImportedItem[];

  @Prop({ type: [ImportErrorSchema], default: [] })
  errors: ImportError[];

  @Prop({ required: true, enum: ['iran', 'foreign'], default: 'iran' })
  server: 'iran' | 'foreign';

  @Prop()
  startedAt?: Date;

  @Prop()
  completedAt?: Date;

  // Timestamps (automatically managed by Mongoose)
  createdAt?: Date;
  updatedAt?: Date;
}

export const ImportJobSchema = SchemaFactory.createForClass(ImportJob);

// Indexes for efficient queries
ImportJobSchema.index({ userId: 1 });
ImportJobSchema.index({ status: 1 });
ImportJobSchema.index({ userId: 1, status: 1 });
ImportJobSchema.index({ createdAt: -1 });
ImportJobSchema.index({ source: 1, sourceUsername: 1 });
