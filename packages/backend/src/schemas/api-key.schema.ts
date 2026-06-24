import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ApiKeyDocument = ApiKey & Document;

/**
 * ApiKey Schema
 * Stores API keys for Enterprise tier users.
 * The full key is never stored — only a SHA-256 hash and the first 8 characters (prefix).
 * Requirements: 20.1, 20.3
 */
@Schema({ collection: 'api_keys', timestamps: true })
export class ApiKey {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  /**
   * SHA-256 hash of the full API key.
   * Used for authentication lookups.
   */
  @Prop({ type: String, required: true, unique: true })
  keyHash: string;

  /**
   * First 8 characters of the raw key (e.g. "pk_live_").
   * Shown to the user for identification purposes.
   */
  @Prop({ type: String, required: true })
  keyPrefix: string;

  /** Human-readable label for this key */
  @Prop({ type: String, required: true, trim: true, maxlength: 100 })
  name: string;

  @Prop({ type: Date, default: null })
  lastUsedAt: Date | null;

  @Prop({ type: Date, default: null })
  revokedAt: Date | null;

  // Timestamps (automatically managed by Mongoose)
  createdAt?: Date;
  updatedAt?: Date;
}

export const ApiKeySchema = SchemaFactory.createForClass(ApiKey);

// Compound index for listing a user's active keys efficiently
ApiKeySchema.index({ userId: 1, revokedAt: 1 });
