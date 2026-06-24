import { Model } from 'mongoose';
import { ContentDocument } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';
export declare class StorageService {
    private readonly contentModel;
    private readonly redisService;
    private readonly logger;
    constructor(contentModel: Model<ContentDocument>, redisService: RedisService);
    calculateStorageUsage(userId: string): Promise<number>;
    getStorageQuota(plan: 'free' | 'pro' | 'enterprise'): number;
    getStorageStats(userId: string, plan: 'free' | 'pro' | 'enterprise'): Promise<{
        usedBytes: number;
        quotaBytes: number;
        usedGB: number;
        quotaGB: number;
        percentageUsed: number;
        isUnlimited: boolean;
        remainingBytes: number;
        remainingGB: number;
    }>;
    checkQuota(userId: string, fileSize: number, plan: 'free' | 'pro' | 'enterprise'): Promise<{
        allowed: boolean;
        currentUsage: number;
        quota: number;
        newUsage: number;
        message?: string;
    }>;
    invalidateCache(userId: string): Promise<void>;
    formatBytes(bytes: number): string;
    isNearQuota(userId: string, plan: 'free' | 'pro' | 'enterprise'): Promise<{
        isNearQuota: boolean;
        percentageUsed: number;
        threshold: number;
    }>;
}
//# sourceMappingURL=storage.service.d.ts.map