import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type AnalyticsEventDocument = AnalyticsEvent & Document;

@Schema({ collection: 'analytics_events', timestamps: true })
export class AnalyticsEvent {
  @Prop({ required: true, enum: ['view', 'click', 'share', 'save', 'product_click'] })
  type: 'view' | 'click' | 'share' | 'save' | 'product_click';

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Content' })
  contentId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Product' })
  productId?: Types.ObjectId;

  @Prop({
    type: {
      ipAddress: { type: String, required: true },
      userAgent: { type: String, required: true },
      referrer: { type: String },
      country: { type: String },
      city: { type: String },
      device: { type: String, enum: ['mobile', 'tablet', 'desktop'], required: true },
      browser: { type: String },
      os: { type: String },
    },
    required: true,
  })
  metadata: {
    ipAddress: string;
    userAgent: string;
    referrer?: string;
    country?: string;
    city?: string;
    device: 'mobile' | 'tablet' | 'desktop';
    browser?: string;
    os?: string;
  };

  @Prop({ required: true })
  sessionId: string;

  @Prop({ required: true, default: Date.now })
  timestamp: Date;
}

export const AnalyticsEventSchema = SchemaFactory.createForClass(AnalyticsEvent);

// Indexes
AnalyticsEventSchema.index({ userId: 1 });
AnalyticsEventSchema.index({ contentId: 1 });
AnalyticsEventSchema.index({ productId: 1 });
AnalyticsEventSchema.index({ timestamp: -1 });
AnalyticsEventSchema.index({ sessionId: 1 });
AnalyticsEventSchema.index({ userId: 1, timestamp: -1 });
AnalyticsEventSchema.index({ contentId: 1, timestamp: -1 });

// TTL index - automatically delete events older than 90 days
AnalyticsEventSchema.index({ timestamp: 1 }, { expireAfterSeconds: 7776000 }); // 90 days in seconds
