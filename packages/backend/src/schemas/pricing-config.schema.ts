import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type PricingConfigDocument = PricingConfig & Document;

/**
 * Admin-configurable pricing rules for integration-based uploads.
 * Only one document exists (singleton pattern via `key: 'global'`).
 */
@Schema({ collection: 'pricing_config', timestamps: true })
export class PricingConfig {
  /** Singleton key */
  @Prop({ required: true, unique: true, default: 'global' })
  key: string;

  /**
   * Integration upload pricing tiers (Instagram sync).
   * Each tier defines a file-size range and cost per MB in IRR.
   */
  @Prop({
    type: [
      {
        label: { type: String, required: true },
        minSizeMB: { type: Number, required: true },
        maxSizeMB: { type: Number }, // undefined = unlimited
        pricePerMB: { type: Number, required: true }, // IRR per MB
      },
    ],
    default: [
      { label: 'کوچک (< 5 MB)', minSizeMB: 0, maxSizeMB: 5, pricePerMB: 500 },
      { label: 'متوسط (5–50 MB)', minSizeMB: 5, maxSizeMB: 50, pricePerMB: 300 },
      { label: 'بزرگ (50–200 MB)', minSizeMB: 50, maxSizeMB: 200, pricePerMB: 200 },
      { label: 'خیلی بزرگ (> 200 MB)', minSizeMB: 200, pricePerMB: 150 },
    ],
  })
  integrationPricingTiers: Array<{
    label: string;
    minSizeMB: number;
    maxSizeMB?: number;
    pricePerMB: number;
  }>;

  /** Minimum charge per integration file (IRR) */
  @Prop({ required: true, default: 1000 })
  minimumChargeIRR: number;

  /** Free upload quota per month for standard subscribers (MB) */
  @Prop({ required: true, default: 100 })
  freeMonthlyUploadMB: number;

  /** Whether integration billing is enabled */
  @Prop({ required: true, default: true })
  integrationBillingEnabled: boolean;

  /** Overage rate per GB per month (IRR) */
  @Prop({ required: true, default: 60000 })
  overageRatePerGBIRR: number;

  createdAt?: Date;
  updatedAt?: Date;
}

export const PricingConfigSchema = SchemaFactory.createForClass(PricingConfig);
