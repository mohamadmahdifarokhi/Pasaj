import { SubscriptionService } from './subscription.service';
import { SubscriptionTier } from '@pasaj/shared';
export declare class SubscriptionController {
    private readonly subscriptionService;
    private readonly logger;
    constructor(subscriptionService: SubscriptionService);
    getSubscription(req: any): Promise<{
        plan: "free" | "enterprise" | "starter" | "growth";
        status: "active" | "cancelled" | "expired" | "suspended";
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
    }>;
    getStorageStats(req: any): Promise<{
        usedBytes: number;
        quotaBytes: number;
        usedGB: number;
        quotaGB: number;
        percentageUsed: number;
        isUnlimited: boolean;
        remainingBytes: number;
        remainingGB: number;
    }>;
    checkStorageWarning(req: any): Promise<{
        isNearQuota: boolean;
        percentageUsed: number;
        threshold: number;
    }>;
    getOverageInfo(req: any): Promise<{
        hasOverage: boolean;
        overageGB: number;
        charges: number;
        usedGB: number;
        quotaGB: number;
        plan: string;
        isUnlimited: boolean;
        ratePerGB: number;
    }>;
    upgradeTier(req: any, plan: SubscriptionTier): Promise<{
        success: boolean;
        message: string;
        plan: "free" | "enterprise" | "starter" | "growth";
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
    }>;
    downgradeTier(req: any, plan: SubscriptionTier): Promise<{
        success: boolean;
        message: string;
        plan: "free" | "enterprise" | "starter" | "growth";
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
        exceedsQuota: boolean;
        storageStats: {
            usedBytes: number;
            quotaBytes: number;
            usedGB: number;
            quotaGB: number;
            percentageUsed: number;
            isUnlimited: boolean;
            remainingBytes: number;
            remainingGB: number;
        };
    }>;
}
//# sourceMappingURL=subscription.controller.d.ts.map