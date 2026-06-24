import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type VerificationRequestDocument = VerificationRequest & Document;

export enum VerificationMethod {
  OAUTH = 'oauth',
  VERIFICATION_CODE = 'verification_code',
  BIO_LINK = 'bio_link',
  SCREENSHOT = 'screenshot',
  MANUAL_REVIEW = 'manual_review',
}

export enum VerificationStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export interface VerificationAttempt {
  timestamp: Date;
  method: VerificationMethod;
  status: 'success' | 'failed';
  notes?: string;
}

@Schema({ collection: 'verification_requests', timestamps: true })
export class VerificationRequest {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  instagramUsername: string;

  @Prop({ default: 'instagram' })
  platform: string; // 'instagram' | 'telegram' | 'whatsapp' | 'bale' | 'eitaa'

  @Prop({
    type: String,
    enum: Object.values(VerificationMethod),
    required: true,
  })
  method: VerificationMethod;

  @Prop({
    type: String,
    enum: Object.values(VerificationStatus),
    default: VerificationStatus.PENDING,
    index: true,
  })
  status: VerificationStatus;

  @Prop({ type: String, length: 8 })
  verificationCode?: string;

  @Prop({ type: String })
  verificationUrl?: string;

  @Prop({ type: String })
  screenshotUrl?: string;

  @Prop({
    type: [
      {
        timestamp: { type: Date, required: true },
        method: { type: String, enum: Object.values(VerificationMethod), required: true },
        status: { type: String, enum: ['success', 'failed'], required: true },
        notes: { type: String },
      },
    ],
    default: [],
  })
  attempts: VerificationAttempt[];

  @Prop({ type: Date })
  verifiedAt?: Date;

  /**
   * For social bot flows (e.g. Bale): set when the verification bot receives
   * the matching code in a DM. Admin still gives final approval, but this proves
   * the user controls the account.
   */
  @Prop({ type: Date })
  botReceivedAt?: Date;

  /** Chat/sender id reported by the bot that sent the matching code. */
  @Prop({ type: String })
  botSenderId?: string;

  @Prop({ type: Date })
  expiresAt?: Date;

  @Prop({ type: String })
  failureReason?: string;

  // Timestamps (automatically managed by Mongoose)
  createdAt?: Date;
  updatedAt?: Date;
}

export const VerificationRequestSchema = SchemaFactory.createForClass(VerificationRequest);

// Indexes for efficient queries
VerificationRequestSchema.index({ userId: 1, status: 1 });
VerificationRequestSchema.index({ instagramUsername: 1 });
VerificationRequestSchema.index({ createdAt: 1 });

