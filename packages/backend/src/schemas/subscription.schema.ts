import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type SubscriptionDocument = Subscription & Document;

@Schema({ collection: 'subscriptions', timestamps: true })
export class Subscription {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ required: true, enum: ['free', 'starter', 'growth', 'enterprise'], default: 'free' })
  plan: 'free' | 'starter' | 'growth' | 'enterprise';

  @Prop({ required: true, enum: ['active', 'cancelled', 'expired', 'suspended'], default: 'active' })
  status: 'active' | 'cancelled' | 'expired' | 'suspended';

  @Prop({ required: true, default: () => new Date() })
  currentPeriodStart: Date;

  @Prop({ required: true })
  currentPeriodEnd: Date;

  @Prop({ required: true, default: true })
  autoRenew: boolean;

  @Prop({
    type: {
      maxStorageGB: { type: Number, required: true },
      maxVideos: { type: Number, required: true },
      maxProducts: { type: Number, required: true },
      customDomain: { type: Boolean, required: true },
      advancedAnalytics: { type: Boolean, required: true },
      prioritySupport: { type: Boolean, required: true },
      whiteLabel: { type: Boolean, required: true },
      apiAccess: { type: Boolean, required: true },
      bulkImport: { type: Boolean, required: true },
    },
    required: true,
  })
  features: {
    maxStorageGB: number;
    maxVideos: number;
    maxProducts: number;
    customDomain: boolean;
    advancedAnalytics: boolean;
    prioritySupport: boolean;
    whiteLabel: boolean;
    apiAccess: boolean;
    bulkImport: boolean;
  };

  @Prop({
    type: {
      storageUsedGB: { type: Number, required: true, default: 0 },
      videoCount: { type: Number, required: true, default: 0 },
      productCount: { type: Number, required: true, default: 0 },
      monthlyViews: { type: Number, required: true, default: 0 },
      bandwidthUsedGB: { type: Number, required: true, default: 0 },
    },
    required: true,
    default: {
      storageUsedGB: 0,
      videoCount: 0,
      productCount: 0,
      monthlyViews: 0,
      bandwidthUsedGB: 0,
    },
  })
  usage: {
    storageUsedGB: number;
    videoCount: number;
    productCount: number;
    monthlyViews: number;
    bandwidthUsedGB: number;
  };

  // Timestamps (automatically managed by Mongoose)
  createdAt?: Date;
  updatedAt?: Date;
}

export const SubscriptionSchema = SchemaFactory.createForClass(Subscription);

// Indexes
SubscriptionSchema.index({ userId: 1 }, { unique: true });
SubscriptionSchema.index({ status: 1 });
SubscriptionSchema.index({ currentPeriodEnd: 1 });
SubscriptionSchema.index({ plan: 1 });
