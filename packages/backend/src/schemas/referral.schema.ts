import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ReferralCodeDocument = ReferralCode & Document;

/**
 * ReferralCode
 *
 * Each user gets a unique referral code. When a new user signs up (or claims a
 * store) using that code, both the referrer and the new user receive a wallet
 * credit once the referred user becomes "qualified" (e.g. activates a store).
 *
 * This is the sustainable growth engine: every happy seller brings the next one,
 * and the "powered by Pasaj" storefront footer keeps the loop running.
 */
@Schema({ collection: 'referral_codes', timestamps: true })
export class ReferralCode {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  /** Public, shareable code (e.g. "ALI4F2"). */
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code: string;

  /** Number of users who signed up with this code. */
  @Prop({ default: 0 })
  signupCount: number;

  /** Number of referred users who became qualified (store activated). */
  @Prop({ default: 0 })
  qualifiedCount: number;

  /** Total reward (IRR) earned through this code. */
  @Prop({ default: 0 })
  totalRewardIRR: number;

  createdAt?: Date;
  updatedAt?: Date;
}

export const ReferralCodeSchema = SchemaFactory.createForClass(ReferralCode);
ReferralCodeSchema.index({ userId: 1 }, { unique: true });
ReferralCodeSchema.index({ code: 1 }, { unique: true });

// ─── Referral event (one per referred user) ──────────────────────────────────

export type ReferralEventDocument = ReferralEvent & Document;

@Schema({ collection: 'referral_events', timestamps: true })
export class ReferralEvent {
  /** The user who owns the referral code (the inviter). */
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  referrerId: Types.ObjectId;

  /** The newly-registered user (the invitee). */
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  referredUserId: Types.ObjectId;

  @Prop({ required: true, uppercase: true })
  code: string;

  /**
   *  - pending:    invitee signed up, reward not yet released
   *  - qualified:  invitee met the qualification condition; rewards paid
   *  - reverted:   reward reversed (fraud / abuse)
   */
  @Prop({ required: true, enum: ['pending', 'qualified', 'reverted'], default: 'pending' })
  status: 'pending' | 'qualified' | 'reverted';

  /** Reward granted to the referrer (IRR). */
  @Prop({ default: 0 })
  referrerRewardIRR: number;

  /** Reward granted to the invitee (IRR). */
  @Prop({ default: 0 })
  referredRewardIRR: number;

  @Prop()
  qualifiedAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

export const ReferralEventSchema = SchemaFactory.createForClass(ReferralEvent);
ReferralEventSchema.index({ referrerId: 1, createdAt: -1 });
ReferralEventSchema.index({ referredUserId: 1 }, { unique: true });
ReferralEventSchema.index({ code: 1 });
