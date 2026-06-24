import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

/**
 * Push Subscription Schema
 * Stores Web Push API subscriptions for users
 *
 * Task 9.5: Push notification subscription storage
 * Requirement 10.9: Support push notifications for important updates
 */
@Schema({ timestamps: true })
export class PushSubscription {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true, index: true })
  userId: MongooseSchema.Types.ObjectId;

  @Prop({ required: true })
  endpoint: string;

  @Prop({ type: Object, required: true })
  keys: {
    p256dh: string;
    auth: string;
  };

  @Prop({ default: true })
  active: boolean;

  @Prop()
  userAgent?: string;

  @Prop()
  lastUsed?: Date;

  @Prop()
  createdAt?: Date;

  @Prop()
  updatedAt?: Date;
}

export type PushSubscriptionDocument = PushSubscription & Document;

export const PushSubscriptionSchema = SchemaFactory.createForClass(PushSubscription);

// Create compound index for userId and endpoint to prevent duplicates
PushSubscriptionSchema.index({ userId: 1, endpoint: 1 }, { unique: true });
