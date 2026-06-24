import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ProductPageDocument = ProductPage & Document;

/**
 * Optional detailed page for a product.
 * Content creators can write rich descriptions, specs, and FAQs.
 */
@Schema({ collection: 'product_pages', timestamps: true })
export class ProductPage {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true, unique: true })
  productId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  /** Rich text / markdown body */
  @Prop({ required: true, default: '' })
  body: string;

  /** Key-value specifications table */
  @Prop({
    type: [{ key: String, value: String }],
    default: [],
  })
  specs: Array<{ key: string; value: string }>;

  /** FAQ items */
  @Prop({
    type: [{ question: String, answer: String }],
    default: [],
  })
  faqs: Array<{ question: string; answer: string }>;

  /** Extra images for the page */
  @Prop({ type: [String], default: [] })
  images: string[];

  /** SEO */
  @Prop({
    type: {
      title: String,
      description: String,
      keywords: [String],
    },
    default: {},
  })
  seo: {
    title?: string;
    description?: string;
    keywords?: string[];
  };

  @Prop({ required: true, enum: ['draft', 'published'], default: 'draft' })
  status: 'draft' | 'published';

  createdAt?: Date;
  updatedAt?: Date;
}

export const ProductPageSchema = SchemaFactory.createForClass(ProductPage);
ProductPageSchema.index({ productId: 1 }, { unique: true });
ProductPageSchema.index({ userId: 1 });
