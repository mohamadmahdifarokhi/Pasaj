import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PaymentTransactionDocument = PaymentTransaction & Document;

@Schema({ collection: 'payment_transactions', timestamps: true })
export class PaymentTransaction {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  /** ZarinPal authority token */
  @Prop({ required: true, unique: true })
  authority: string;

  /** Amount in Rials */
  @Prop({ required: true, min: 10000 })
  amount: number;

  /** Payment status */
  @Prop({ required: true, enum: ['pending', 'success', 'failed'], default: 'pending' })
  status: 'pending' | 'success' | 'failed';

  /** ZarinPal reference ID (set after successful verification) */
  @Prop()
  refId?: number;

  /** Card PAN (masked, set after successful verification) */
  @Prop()
  cardPan?: string;

  /** Description */
  @Prop({ default: 'شارژ کیف پول از درگاه زرین‌پال' })
  description?: string;

  createdAt?: Date;
  updatedAt?: Date;
}

export const PaymentTransactionSchema = SchemaFactory.createForClass(PaymentTransaction);
PaymentTransactionSchema.index({ userId: 1, createdAt: -1 });
PaymentTransactionSchema.index({ authority: 1 }, { unique: true });
PaymentTransactionSchema.index({ status: 1 });
