import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type InventoryChangeDocument = InventoryChange & Document;

export type InventoryChangeReason =
  | 'manual_adjustment'
  | 'sale'
  | 'return'
  | 'restock'
  | 'correction'
  | 'initial';

@Schema({ collection: 'inventory_changes', timestamps: true })
export class InventoryChange {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true, index: true })
  productId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  /**
   * The change in quantity (positive = increase, negative = decrease).
   */
  @Prop({ required: true })
  delta: number;

  /**
   * Quantity before the change.
   */
  @Prop({ required: true, min: 0 })
  previousQuantity: number;

  /**
   * Quantity after the change.
   */
  @Prop({ required: true, min: 0 })
  newQuantity: number;

  /**
   * Reason for the inventory change.
   */
  @Prop({
    required: true,
    enum: ['manual_adjustment', 'sale', 'return', 'restock', 'correction', 'initial'],
    default: 'manual_adjustment',
  })
  reason: InventoryChangeReason;

  /**
   * Optional note for the change.
   */
  @Prop()
  note?: string;
}

export const InventoryChangeSchema = SchemaFactory.createForClass(InventoryChange);

// Compound index for efficient history queries
InventoryChangeSchema.index({ productId: 1, createdAt: -1 });
InventoryChangeSchema.index({ userId: 1, createdAt: -1 });
