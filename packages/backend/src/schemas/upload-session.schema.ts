import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type UploadSessionDocument = UploadSession & Document;

/**
 * Upload Session Schema
 * Tracks chunked upload progress for large files
 * Requirements: 3.1, 3.2 (Auto-Upload System)
 */
@Schema({ collection: 'upload_sessions', timestamps: true })
export class UploadSession {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true })
  fileName: string;

  @Prop({ required: true })
  fileSize: number;

  @Prop({ required: true })
  mimeType: string;

  @Prop({ required: true, enum: ['video', 'image'] })
  contentType: 'video' | 'image';

  @Prop({ required: true })
  totalChunks: number;

  @Prop({ required: true, default: 5242880 }) // 5MB default chunk size
  chunkSize: number;

  @Prop({ type: [Number], default: [] })
  uploadedChunks: number[];

  @Prop({ required: true, enum: ['pending', 'uploading', 'completed', 'failed', 'cancelled'], default: 'pending' })
  status: 'pending' | 'uploading' | 'completed' | 'failed' | 'cancelled';

  @Prop()
  errorMessage?: string;

  @Prop({
    type: {
      title: { type: String },
      description: { type: String },
      caption: { type: String },
      tags: { type: [String], default: [] },
      category: { type: String },
    },
  })
  metadata?: {
    title?: string;
    description?: string;
    caption?: string;
    tags?: string[];
    category?: string;
  };

  @Prop()
  contentId?: Types.ObjectId;

  @Prop()
  expiresAt: Date;

  // Timestamps (automatically managed by Mongoose)
  createdAt?: Date;
  updatedAt?: Date;
}

export const UploadSessionSchema = SchemaFactory.createForClass(UploadSession);

// Indexes
UploadSessionSchema.index({ userId: 1 });
UploadSessionSchema.index({ status: 1 });
UploadSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index for automatic cleanup
UploadSessionSchema.index({ userId: 1, status: 1 });
UploadSessionSchema.index({ createdAt: -1 });
