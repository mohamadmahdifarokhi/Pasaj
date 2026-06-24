import { Document } from 'mongoose';
export type PricingConfigDocument = PricingConfig & Document;
export declare class PricingConfig {
    key: string;
    integrationPricingTiers: Array<{
        label: string;
        minSizeMB: number;
        maxSizeMB?: number;
        pricePerMB: number;
    }>;
    minimumChargeIRR: number;
    freeMonthlyUploadMB: number;
    integrationBillingEnabled: boolean;
    overageRatePerGBIRR: number;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const PricingConfigSchema: import("mongoose").Schema<PricingConfig, import("mongoose").Model<PricingConfig, any, any, any, Document<unknown, any, PricingConfig, any, {}> & PricingConfig & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, PricingConfig, Document<unknown, {}, import("mongoose").FlatRecord<PricingConfig>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<PricingConfig> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=pricing-config.schema.d.ts.map