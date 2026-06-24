import { Document, Types } from 'mongoose';
export type SubscriptionDocument = Subscription & Document;
export declare class Subscription {
    userId: Types.ObjectId;
    plan: 'free' | 'starter' | 'growth' | 'enterprise';
    status: 'active' | 'cancelled' | 'expired' | 'suspended';
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    autoRenew: boolean;
    features: {
        maxStorageGB: number;
        maxVideos: number;
        maxProducts: number;
        customDomain: boolean;
        advancedAnalytics: boolean;
        prioritySupport: boolean;
        whiteLabel: boolean;
        apiAccess: boolean;
        bulkImport: boolean;
    };
    usage: {
        storageUsedGB: number;
        videoCount: number;
        productCount: number;
        monthlyViews: number;
        bandwidthUsedGB: number;
    };
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const SubscriptionSchema: import("mongoose").Schema<Subscription, import("mongoose").Model<Subscription, any, any, any, Document<unknown, any, Subscription, any, {}> & Subscription & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Subscription, Document<unknown, {}, import("mongoose").FlatRecord<Subscription>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Subscription> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=subscription.schema.d.ts.map