import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ProductDocument = Product & Document;

@Schema({ collection: 'products', timestamps: true })
export class Product {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, minlength: 1, maxlength: 200 })
  name: string;

  @Prop({ required: true })
  description: string;

  @Prop({ required: true, min: 0 })
  price: number;

  @Prop({ required: true, enum: ['IRR', 'USD'], default: 'IRR' })
  currency: 'IRR' | 'USD';

  @Prop({ min: 0 })
  compareAtPrice?: number;

  @Prop({ type: [String], default: [] })
  images: string[];

  @Prop({
    type: [
      {
        id: { type: String, required: true },
        name: { type: String, required: true },
        options: { type: Map, of: String },
        price: { type: Number },
        sku: { type: String },
        inventory: { type: Number },
        image: { type: String },
      },
    ],
    default: [],
  })
  variants: Array<{
    id: string;
    name: string;
    options: Map<string, string>;
    price?: number;
    sku?: string;
    inventory?: number;
    image?: string;
  }>;

  @Prop({
    type: {
      tracked: { type: Boolean, default: false },
      quantity: { type: Number },
      lowStockThreshold: { type: Number },
      allowBackorder: { type: Boolean, default: false },
    },
    default: { tracked: false, allowBackorder: false },
  })
  inventory: {
    tracked: boolean;
    quantity?: number;
    lowStockThreshold?: number;
    allowBackorder: boolean;
  };

  @Prop({ required: true })
  category: string;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop()
  sku?: string;

  @Prop()
  barcode?: string;

  @Prop({ min: 0 })
  weight?: number;

  @Prop({
    type: {
      length: { type: Number, required: true },
      width: { type: Number, required: true },
      height: { type: Number, required: true },
      unit: { type: String, enum: ['cm', 'in'], default: 'cm' },
    },
  })
  dimensions?: {
    length: number;
    width: number;
    height: number;
    unit: 'cm' | 'in';
  };

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Content' }], default: [] })
  linkedContent: Types.ObjectId[];

  @Prop({
    type: [
      {
        type: { type: String, enum: ['website', 'instagram', 'telegram', 'whatsapp'], required: true },
        url: { type: String, required: true },
      },
    ],
    default: [],
  })
  externalLinks: Array<{
    type: 'website' | 'instagram' | 'telegram' | 'whatsapp';
    url: string;
  }>;

  @Prop({
    type: [
      {
        label: { type: String, required: true },
        url: { type: String, required: true },
        platform: { type: String, enum: ['digikala', 'torob', 'basalam', 'website', 'other'], default: 'other' },
      },
    ],
    default: [],
  })
  purchaseLinks: Array<{
    label: string;
    url: string;
    platform?: 'digikala' | 'torob' | 'basalam' | 'website' | 'other';
  }>;

  @Prop({ required: true, enum: ['active', 'draft', 'archived'], default: 'draft' })
  status: 'active' | 'draft' | 'archived';

  @Prop({
    type: {
      title: { type: String },
      description: { type: String },
      keywords: { type: [String] },
    },
  })
  seo?: {
    title?: string;
    description?: string;
    keywords?: string[];
  };

  @Prop({
    type: {
      views: { type: Number, default: 0 },
      clicks: { type: Number, default: 0 },
      conversionRate: { type: Number, default: 0 },
    },
    default: { views: 0, clicks: 0, conversionRate: 0 },
  })
  analytics: {
    views: number;
    clicks: number;
    conversionRate: number;
  };
}

export const ProductSchema = SchemaFactory.createForClass(Product);

// Indexes
ProductSchema.index({ userId: 1 });
ProductSchema.index({ status: 1 });
ProductSchema.index({ category: 1 });
ProductSchema.index({ userId: 1, status: 1 });
ProductSchema.index({ tags: 1 });

