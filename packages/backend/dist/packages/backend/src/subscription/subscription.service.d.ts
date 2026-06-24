import { Model } from 'mongoose';
import { SubscriptionDocument } from '../schemas/subscription.schema';
import { UserDocument } from '../schemas/user.schema';
import { ContentDocument } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';
import { SubscriptionTier, SubscriptionFeatures } from '@pasaj/shared';
export declare class SubscriptionService {
    private readonly subscriptionModel;
    private readonly userModel;
    private readonly contentModel;
    private readonly redisService;
    private readonly logger;
    constructor(subscriptionModel: Model<SubscriptionDocument>, userModel: Model<UserDocument>, contentModel: Model<ContentDocument>, redisService: RedisService);
    getSubscription(userId: string): Promise<SubscriptionDocument>;
    checkFeatureAccess(userId: string, feature: keyof SubscriptionFeatures): Promise<boolean>;
    enforceStorageQuota(userId: string, additionalSize: number): Promise<{
        allowed: boolean;
        currentUsage: number;
        quota: number;
        newUsage: number;
        message?: string;
    }>;
    private getStorageQuotaBytes;
    private calculateStorageUsage;
    invalidateCache(userId: string): Promise<void>;
    invalidateStorageCache(userId: string): Promise<void>;
    private formatBytes;
    getStorageStats(userId: string): Promise<{
        usedBytes: number;
        quotaBytes: number;
        usedGB: number;
        quotaGB: number;
        percentageUsed: number;
        isUnlimited: boolean;
        remainingBytes: number;
        remainingGB: number;
    }>;
    isNearQuota(userId: string): Promise<{
        isNearQuota: boolean;
        percentageUsed: number;
        threshold: number;
    }>;
    upgradeTier(userId: string, newPlan: SubscriptionTier): Promise<SubscriptionDocument>;
    downgradeTier(userId: string, newPlan: SubscriptionTier): Promise<SubscriptionDocument>;
    updateStorageUsage(userId: string): Promise<void>;
    getStorageUsageInfo(userId: string): Promise<{
        usedBytes: number;
        usedGB: number;
        quotaBytes: number;
        quotaGB: number;
        percentageUsed: number;
        isUnlimited: boolean;
        remainingBytes: number;
        remainingGB: number;
        plan: string;
    }>;
    calculateOverage(userId: string): Promise<number>;
    calculateOverageCharges(userId: string): Promise<number>;
    getOverageInfo(userId: string): Promise<{
        hasOverage: boolean;
        overageGB: number;
        charges: number;
        usedGB: number;
        quotaGB: number;
        plan: string;
        isUnlimited: boolean;
        ratePerGB: number;
    }>;
}
//# sourceMappingURL=subscription.service.d.ts.map