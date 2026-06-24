import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type BatchUploadSessionDocument = BatchUploadSession & Document;

/**
 * Batch Upload Session Schema
 * Tracks progress for batch uploads of multiple files
 * Requirements: 3.8 (Batch upload support)
 */
@Schema({ collection: 'batch_upload_sessions', timestamps: true })
export class BatchUploadSession {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true })
  totalFiles: number;

  @Prop({ type: [Types.ObjectId], ref: 'UploadSession', default: [] })
  uploadSessions: Types.ObjectId[];

  @Prop({
    required: true,
    enum: ['pending', 'uploading', 'completed', 'partial', 'failed', 'cancelled'],
    default: 'pending',
  })
  status: 'pending' | 'uploading' | 'completed' | 'partial' | 'failed' | 'cancelled';

  @Prop({
    type: {
      total: { type: Number, required: true },
      completed: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      uploading: { type: Number, default: 0 },
      pending: { type: Number, default: 0 },
    },
    required: true,
  })
  progress: {
    total: number;
    completed: number;
    failed: number;
    uploading: number;
    pending: number;
  };

  @Prop({ type: [String], default: [] })
  failedFiles: string[];

  @Prop()
  expiresAt: Date;

  // Timestamps (automatically managed by Mongoose)
  createdAt?: Date;
  updatedAt?: Date;
}

export const BatchUploadSessionSchema = SchemaFactory.createForClass(BatchUploadSession);

// Indexes
BatchUploadSessionSchema.index({ userId: 1 });
BatchUploadSessionSchema.index({ status: 1 });
BatchUploadSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index for automatic cleanup
BatchUploadSessionSchema.index({ userId: 1, status: 1 });
BatchUploadSessionSchema.index({ createdAt: -1 });
