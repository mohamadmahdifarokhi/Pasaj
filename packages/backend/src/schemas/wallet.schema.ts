import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type WalletDocument = Wallet & Document;

@Schema({ collection: 'wallets', timestamps: true })
export class Wallet {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  /** Balance in IRR (Rials) */
  @Prop({ required: true, default: 0, min: 0 })
  balance: number;

  /** Total charged (lifetime) */
  @Prop({ required: true, default: 0 })
  totalCharged: number;

  /** Total topped up (lifetime) */
  @Prop({ required: true, default: 0 })
  totalTopUp: number;

  createdAt?: Date;
  updatedAt?: Date;
}

export const WalletSchema = SchemaFactory.createForClass(Wallet);
WalletSchema.index({ userId: 1 }, { unique: true });

// ─── Transaction ────────────────────────────────────────────────────────────

export type WalletTransactionDocument = WalletTransaction & Document;

@Schema({ collection: 'wallet_transactions', timestamps: true })
export class WalletTransaction {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, enum: ['charge', 'topup', 'refund'] })
  type: 'charge' | 'topup' | 'refund';

  /** Amount in IRR — always positive */
  @Prop({ required: true, min: 0 })
  amount: number;

  /** Balance after this transaction */
  @Prop({ required: true })
  balanceAfter: number;

  @Prop()
  description?: string;

  /** Reference to content/import job that triggered the charge */
  @Prop({ type: Types.ObjectId })
  referenceId?: Types.ObjectId;

  @Prop({ enum: ['content', 'import_job', 'manual'] })
  referenceType?: 'content' | 'import_job' | 'manual';

  /** File size in bytes (for integration charges) */
  @Prop()
  fileSizeBytes?: number;

  createdAt?: Date;
}

export const WalletTransactionSchema = SchemaFactory.createForClass(WalletTransaction);
WalletTransactionSchema.index({ userId: 1, createdAt: -1 });
WalletTransactionSchema.index({ referenceId: 1 });
