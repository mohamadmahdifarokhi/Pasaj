import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ModerationDocument = ModerationRecord & Document;

export enum ModerationStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REMOVED = 'removed',
  APPEALED = 'appealed',
}

export enum ModerationAction {
  FLAG = 'flag',
  REMOVE = 'remove',
  APPROVE = 'approve',
  APPEAL = 'appeal',
  APPEAL_APPROVED = 'appeal_approved',
  APPEAL_REJECTED = 'appeal_rejected',
}

/**
 * ModerationRecord schema
 *
 * Tracks flagged content and moderation actions.
 * Requirements:
 * - 21.1: Admin interface for reviewing flagged Content_Items
 * - 21.2: Allow platform administrators to remove Content_Items
 * - 21.4: Maintain audit log of all moderation actions
 * - 21.5: Allow Store_Owners to appeal content removal decisions
 * - 21.6: Reporting mechanism for visitors to flag inappropriate content
 * - 21.7: Auto-hide content flagged 3 times pending review
 */
@Schema({ collection: 'moderation_records', timestamps: true })
export class ModerationRecord {
  @Prop({ type: Types.ObjectId, ref: 'Content', required: true })
  contentId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  contentOwnerId: Types.ObjectId;

  @Prop({
    required: true,
    enum: Object.values(ModerationStatus),
    default: ModerationStatus.PENDING,
    index: true,
  })
  status: ModerationStatus;

  /** Number of times this content has been flagged by visitors */
  @Prop({ type: Number, default: 0 })
  flagCount: number;

  /** Whether the content is currently hidden pending review */
  @Prop({ type: Boolean, default: false })
  isHidden: boolean;

  /** Audit log of all moderation actions */
  @Prop({
    type: [
      {
        action: { type: String, enum: Object.values(ModerationAction), required: true },
        performedBy: { type: Types.ObjectId, ref: 'User' }, // null for automated/visitor actions
        performedByRole: { type: String, enum: ['admin', 'visitor', 'system'], required: true },
        reason: { type: String },
        notes: { type: String },
        timestamp: { type: Date, required: true, default: Date.now },
      },
    ],
    default: [],
  })
  auditLog: Array<{
    action: ModerationAction;
    performedBy?: Types.ObjectId;
    performedByRole: 'admin' | 'visitor' | 'system';
    reason?: string;
    notes?: string;
    timestamp: Date;
  }>;

  /** Reason provided when content was removed */
  @Prop({ type: String })
  removalReason?: string;

  /** Admin who performed the final moderation action */
  @Prop({ type: Types.ObjectId, ref: 'User' })
  moderatedBy?: Types.ObjectId;

  /** When the content was moderated (approved or removed) */
  @Prop({ type: Date })
  moderatedAt?: Date;

  /** Appeal text submitted by the store owner */
  @Prop({ type: String })
  appealText?: string;

  /** When the appeal was submitted */
  @Prop({ type: Date })
  appealedAt?: Date;

  /** Owner notification sent flag */
  @Prop({ type: Boolean, default: false })
  ownerNotified: boolean;

  // Timestamps (automatically managed by Mongoose)
  createdAt?: Date;
  updatedAt?: Date;
}

export const ModerationSchema = SchemaFactory.createForClass(ModerationRecord);

// Indexes
ModerationSchema.index({ contentId: 1 }, { unique: true });
ModerationSchema.index({ status: 1, createdAt: -1 });
ModerationSchema.index({ contentOwnerId: 1 });
ModerationSchema.index({ isHidden: 1 });
