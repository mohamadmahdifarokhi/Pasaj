import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ShortLinkDocument = ShortLink & Document;

/**
 * ShortLink Schema
 * Stores shortened URLs with unique 5-character alphanumeric codes.
 * Format: pasaj.ir/xxxxx
 * Requirements: 8.4, 8.5
 */
@Schema({ collection: 'short_links', timestamps: true })
export class ShortLink {
  /** The unique 5-character alphanumeric code */
  @Prop({ type: String, required: true, unique: true, index: true, minlength: 5, maxlength: 5 })
  code: string;

  /** The target URL this short link redirects to */
  @Prop({ type: String, required: true })
  targetUrl: string;

  /** Optional custom alias (for branded URLs, requirement 8.7) */
  @Prop({ type: String, default: null, sparse: true, unique: true })
  alias: string | null;

  /** The user who created this short link */
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  /** Click count for analytics (requirement 8.8) */
  @Prop({ type: Number, default: 0 })
  clickCount: number;

  /** Whether this short link is active */
  @Prop({ type: Boolean, default: true })
  isActive: boolean;

  // Timestamps (automatically managed by Mongoose)
  createdAt?: Date;
  updatedAt?: Date;
}

export const ShortLinkSchema = SchemaFactory.createForClass(ShortLink);

// Compound index for user's short links listing
ShortLinkSchema.index({ userId: 1, createdAt: -1 });
