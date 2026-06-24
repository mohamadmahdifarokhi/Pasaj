import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type StorefrontDocument = Storefront & Document;

@Schema({ collection: 'storefronts', timestamps: true })
export class Storefront {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({
    type: {
      domain: { type: String, required: true },
      verified: { type: Boolean, default: false },
      sslEnabled: { type: Boolean, default: false },
      verificationToken: { type: String },
    },
  })
  customDomain?: {
    domain: string;
    verified: boolean;
    sslEnabled: boolean;
    verificationToken?: string;
  };

  @Prop({
    type: {
      primaryColor: { type: String, default: '#3B82F6' },
      secondaryColor: { type: String, default: '#10B981' },
      backgroundColor: { type: String, default: '#FFFFFF' },
      textColor: { type: String, default: '#1F2937' },
      fontFamily: { type: String, default: 'Vazir' },
      layout: { type: String, enum: ['grid', 'masonry', 'list'], default: 'grid' },
      gridColumns: { type: Number, enum: [2, 3, 4], default: 3 },
    },
    required: true,
  })
  theme: {
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    textColor: string;
    fontFamily: string;
    layout: 'grid' | 'masonry' | 'list';
    gridColumns: 2 | 3 | 4;
  };

  @Prop({
    type: {
      logo: { type: String },
      coverImage: { type: String },
      favicon: { type: String },
      customFont: { type: String },
      brandPrimaryColor: { type: String },
      brandSecondaryColor: { type: String },
      showPoweredBy: { type: Boolean, default: true },
    },
    default: { showPoweredBy: true },
  })
  branding: {
    logo?: string;
    coverImage?: string;
    favicon?: string;
    customFont?: string;
    brandPrimaryColor?: string;
    brandSecondaryColor?: string;
    showPoweredBy: boolean;
  };

  @Prop({
    type: {
      title: { type: String, required: true },
      description: { type: String, required: true },
      keywords: { type: [String], default: [] },
      ogImage: { type: String },
    },
    required: true,
  })
  seo: {
    title: string;
    description: string;
    keywords: string[];
    ogImage?: string;
  };

  @Prop({
    type: {
      instagram: { type: String },
      telegram: { type: String },
      whatsapp: { type: String },
      bale: { type: String },
      website: { type: String },
    },
    default: {},
  })
  socialLinks: {
    instagram?: string;
    telegram?: string;
    whatsapp?: string;
    bale?: string;
    website?: string;
  };

  @Prop({
    type: {
      showProductPrices: { type: Boolean, default: true },
      showViewCounts: { type: Boolean, default: true },
      enableSearch: { type: Boolean, default: true },
      enableFilters: { type: Boolean, default: true },
      contactInfo: {
        email: { type: String },
        phone: { type: String },
        address: { type: String },
      },
    },
    required: true,
  })
  settings: {
    showProductPrices: boolean;
    showViewCounts: boolean;
    enableSearch: boolean;
    enableFilters: boolean;
    contactInfo: {
      email?: string;
      phone?: string;
      address?: string;
    };
  };

  @Prop({
    type: {
      totalViews: { type: Number, default: 0 },
      uniqueVisitors: { type: Number, default: 0 },
      averageSessionDuration: { type: Number, default: 0 },
    },
    default: { totalViews: 0, uniqueVisitors: 0, averageSessionDuration: 0 },
  })
  analytics: {
    totalViews: number;
    uniqueVisitors: number;
    averageSessionDuration: number;
  };
}

export const StorefrontSchema = SchemaFactory.createForClass(Storefront);

// Indexes
StorefrontSchema.index({ userId: 1 }, { unique: true });
StorefrontSchema.index({ slug: 1 }, { unique: true });
StorefrontSchema.index({ 'customDomain.domain': 1 }, { unique: true, sparse: true });
