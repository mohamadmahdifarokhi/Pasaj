export type SubscriptionTier = 'free' | 'starter' | 'growth' | 'enterprise';
export interface SubscriptionFeatures {
    maxStorageGB: number;
    maxVideos: number;
    maxProducts: number;
    customDomain: boolean;
    advancedAnalytics: boolean;
    prioritySupport: boolean;
    whiteLabel: boolean;
    apiAccess: boolean;
    bulkImport: boolean;
}
export interface UsageStats {
    storageUsedGB: number;
    videoCount: number;
    productCount: number;
    monthlyViews: number;
    bandwidthUsedGB: number;
}
export declare const SUBSCRIPTION_FEATURES: Record<SubscriptionTier, SubscriptionFeatures>;
//# sourceMappingURL=subscription.types.d.ts.map