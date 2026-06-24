import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type MarketingConfigDocument = MarketingConfig & Document;

/**
 * MarketingConfig
 *
 * Single global document (key: 'global') holding tunable growth parameters so
 * the marketing team can adjust incentives without a code deploy.
 */
@Schema({ collection: 'marketing_config', timestamps: true })
export class MarketingConfig {
  @Prop({ required: true, unique: true, default: 'global' })
  key: string;

  /** Wallet credit (IRR) granted to a seller who claims a pre-built store. */
  @Prop({ default: 200000 })
  claimWelcomeCreditIRR: number;

  /** Wallet credit (IRR) granted to a brand-new self-signup. */
  @Prop({ default: 100000 })
  signupWelcomeCreditIRR: number;

  /** Reward (IRR) to the referrer when an invitee qualifies. */
  @Prop({ default: 150000 })
  referrerRewardIRR: number;

  /** Reward (IRR) to the invitee when they qualify. */
  @Prop({ default: 150000 })
  referredRewardIRR: number;

  /** How many public posts to mirror into a claim preview. */
  @Prop({ default: 12 })
  previewPostCount: number;

  /** Hours a claim token stays valid. */
  @Prop({ default: 720 })
  claimTokenTtlHours: number;

  /** Master switch for the claim funnel. */
  @Prop({ default: true })
  claimEnabled: boolean;

  /** Master switch for the referral program. */
  @Prop({ default: true })
  referralEnabled: boolean;

  /**
   * Max number of automated lead previews to build per day. A safety throttle
   * so the platform never hammers the Instagram source or builds previews at
   * spam-scale.
   */
  @Prop({ default: 100 })
  maxDailyPreviewBuilds: number;

  createdAt?: Date;
  updatedAt?: Date;
}

export const MarketingConfigSchema = SchemaFactory.createForClass(MarketingConfig);
MarketingConfigSchema.index({ key: 1 }, { unique: true });
