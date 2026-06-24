"use strict";
var SubscriptionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubscriptionService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const subscription_schema_1 = require("../schemas/subscription.schema");
const user_schema_1 = require("../schemas/user.schema");
const content_schema_1 = require("../schemas/content.schema");
const redis_service_1 = require("../redis/redis.service");
const shared_1 = require("@pasaj/shared");
let SubscriptionService = SubscriptionService_1 = class SubscriptionService {
    subscriptionModel;
    userModel;
    contentModel;
    redisService;
    logger = new common_1.Logger(SubscriptionService_1.name);
    constructor(subscriptionModel, userModel, contentModel, redisService) {
        this.subscriptionModel = subscriptionModel;
        this.userModel = userModel;
        this.contentModel = contentModel;
        this.redisService = redisService;
    }
    async getSubscription(userId) {
        const cacheKey = redis_service_1.REDIS_KEY_PATTERNS.SUBSCRIPTION(userId);
        const cached = await this.redisService.getJson(cacheKey);
        if (cached) {
            this.logger.debug(`Subscription for user ${userId} retrieved from cache`);
            return cached;
        }
        const subscription = await this.subscriptionModel.findOne({
            userId: new mongoose_2.Types.ObjectId(userId),
        });
        if (!subscription) {
            throw new common_1.ForbiddenException('Subscription not found');
        }
        await this.redisService.setJson(cacheKey, subscription.toObject(), redis_service_1.REDIS_TTL.SUBSCRIPTION);
        return subscription;
    }
    async checkFeatureAccess(userId, feature) {
        const subscription = await this.getSubscription(userId);
        const tierMap = {
            free: 'free',
            starter: 'starter',
            growth: 'growth',
            enterprise: 'enterprise',
        };
        const tier = tierMap[subscription.plan] || 'free';
        const features = shared_1.SUBSCRIPTION_FEATURES[tier];
        if (typeof features[feature] === 'boolean') {
            return features[feature];
        }
        if (typeof features[feature] === 'number') {
            const value = features[feature];
            return value === -1 || value > 0;
        }
        return false;
    }
    async enforceStorageQuota(userId, additionalSize) {
        const subscription = await this.getSubscription(userId);
        const currentUsage = await this.calculateStorageUsage(userId);
        const quota = this.getStorageQuotaBytes(subscription.plan);
        const newUsage = currentUsage + additionalSize;
        const allowed = quota === -1 || newUsage <= quota;
        let message;
        if (!allowed) {
            message = `Storage quota exceeded. Current usage: ${this.formatBytes(currentUsage)}, ` +
                `Quota: ${this.formatBytes(quota)}, ` +
                `Additional size: ${this.formatBytes(additionalSize)}, ` +
                `Would exceed by: ${this.formatBytes(newUsage - quota)}`;
        }
        this.logger.debug(`Storage quota check for user ${userId}: ${allowed ? 'ALLOWED' : 'DENIED'} - ` +
            `${this.formatBytes(newUsage)} / ${this.formatBytes(quota)}`);
        return {
            allowed,
            currentUsage,
            quota,
            newUsage,
            message,
        };
    }
    getStorageQuotaBytes(plan) {
        const quotaMap = {
            free: shared_1.STORAGE_QUOTA_GB.FREE * 1024 * 1024 * 1024,
            starter: shared_1.STORAGE_QUOTA_GB.STARTER * 1024 * 1024 * 1024,
            growth: shared_1.STORAGE_QUOTA_GB.GROWTH * 1024 * 1024 * 1024,
            enterprise: -1,
        };
        return quotaMap[plan] || quotaMap.free;
    }
    async calculateStorageUsage(userId) {
        const cacheKey = redis_service_1.REDIS_KEY_PATTERNS.STORAGE_USAGE(userId);
        const cached = await this.redisService.get(cacheKey);
        if (cached) {
            return parseInt(cached, 10);
        }
        const contents = await this.contentModel.find({
            userId: new mongoose_2.Types.ObjectId(userId),
        });
        const totalSize = contents.reduce((sum, content) => sum + content.metadata.size, 0);
        await this.redisService.set(cacheKey, totalSize.toString(), redis_service_1.REDIS_TTL.STORAGE_USAGE);
        return totalSize;
    }
    async invalidateCache(userId) {
        const cacheKey = redis_service_1.REDIS_KEY_PATTERNS.SUBSCRIPTION(userId);
        await this.redisService.del(cacheKey);
        this.logger.debug(`Subscription cache invalidated for user ${userId}`);
    }
    async invalidateStorageCache(userId) {
        const cacheKey = redis_service_1.REDIS_KEY_PATTERNS.STORAGE_USAGE(userId);
        await this.redisService.del(cacheKey);
        this.logger.debug(`Storage usage cache invalidated for user ${userId}`);
    }
    formatBytes(bytes) {
        if (bytes === -1)
            return 'Unlimited';
        if (bytes === 0)
            return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
    }
    async getStorageStats(userId) {
        const subscription = await this.getSubscription(userId);
        const usedBytes = await this.calculateStorageUsage(userId);
        const quotaBytes = this.getStorageQuotaBytes(subscription.plan);
        const isUnlimited = quotaBytes === -1;
        const usedGB = usedBytes / (1024 * 1024 * 1024);
        const quotaGB = isUnlimited ? -1 : quotaBytes / (1024 * 1024 * 1024);
        const percentageUsed = isUnlimited ? 0 : Math.min(100, (usedBytes / quotaBytes) * 100);
        const remainingBytes = isUnlimited ? -1 : Math.max(0, quotaBytes - usedBytes);
        const remainingGB = isUnlimited ? -1 : remainingBytes / (1024 * 1024 * 1024);
        return {
            usedBytes,
            quotaBytes,
            usedGB: Math.round(usedGB * 100) / 100,
            quotaGB: Math.round(quotaGB * 100) / 100,
            percentageUsed: Math.round(percentageUsed * 100) / 100,
            isUnlimited,
            remainingBytes,
            remainingGB: Math.round(remainingGB * 100) / 100,
        };
    }
    async isNearQuota(userId) {
        const stats = await this.getStorageStats(userId);
        const threshold = 80;
        return {
            isNearQuota: !stats.isUnlimited && stats.percentageUsed >= threshold,
            percentageUsed: stats.percentageUsed,
            threshold,
        };
    }
    async upgradeTier(userId, newPlan) {
        const subscription = await this.getSubscription(userId);
        subscription.plan = newPlan;
        subscription.features = shared_1.SUBSCRIPTION_FEATURES[newPlan];
        await subscription.save();
        await this.invalidateCache(userId);
        this.logger.log(`User ${userId} upgraded to ${newPlan} tier`);
        return subscription;
    }
    async downgradeTier(userId, newPlan) {
        const subscription = await this.getSubscription(userId);
        subscription.plan = newPlan;
        subscription.features = shared_1.SUBSCRIPTION_FEATURES[newPlan];
        await subscription.save();
        await this.invalidateCache(userId);
        const stats = await this.getStorageStats(userId);
        if (!stats.isUnlimited && stats.usedBytes > stats.quotaBytes) {
            this.logger.warn(`User ${userId} downgraded to ${newPlan} tier but exceeds quota: ` +
                `${this.formatBytes(stats.usedBytes)} / ${this.formatBytes(stats.quotaBytes)}. ` +
                `Existing content maintained, new uploads will be blocked.`);
        }
        this.logger.log(`User ${userId} downgraded to ${newPlan} tier`);
        return subscription;
    }
    async updateStorageUsage(userId) {
        this.logger.debug(`Updating storage usage for user ${userId}`);
        const contents = await this.contentModel.find({
            userId: new mongoose_2.Types.ObjectId(userId),
        });
        const totalSizeBytes = contents.reduce((sum, content) => sum + content.metadata.size, 0);
        const totalSizeGB = totalSizeBytes / (1024 * 1024 * 1024);
        const videoCount = contents.filter(c => c.type === 'video').length;
        const subscription = await this.subscriptionModel.findOne({
            userId: new mongoose_2.Types.ObjectId(userId),
        });
        if (subscription) {
            subscription.usage.storageUsedGB = Math.round(totalSizeGB * 100) / 100;
            subscription.usage.videoCount = videoCount;
            await subscription.save();
            this.logger.log(`Storage usage updated for user ${userId}: ${subscription.usage.storageUsedGB} GB ` +
                `(${videoCount} videos, ${contents.length} total items)`);
        }
        else {
            this.logger.warn(`Subscription not found for user ${userId}, cannot update usage`);
        }
        await this.invalidateCache(userId);
        await this.invalidateStorageCache(userId);
    }
    async getStorageUsageInfo(userId) {
        const subscription = await this.getSubscription(userId);
        const stats = await this.getStorageStats(userId);
        return {
            ...stats,
            plan: subscription.plan,
        };
    }
    async calculateOverage(userId) {
        const stats = await this.getStorageStats(userId);
        if (stats.isUnlimited) {
            return 0;
        }
        const overageGB = Math.max(0, stats.usedGB - stats.quotaGB);
        this.logger.debug(`Storage overage for user ${userId}: ${overageGB} GB ` +
            `(used: ${stats.usedGB} GB, quota: ${stats.quotaGB} GB)`);
        return Math.round(overageGB * 100) / 100;
    }
    async calculateOverageCharges(userId) {
        const overageGB = await this.calculateOverage(userId);
        const OVERAGE_RATE_PER_GB = 60000;
        const charges = overageGB * OVERAGE_RATE_PER_GB;
        this.logger.debug(`Overage charges for user ${userId}: ${charges} IRR ` +
            `(${overageGB} GB × ${OVERAGE_RATE_PER_GB} IRR/GB)`);
        return Math.round(charges);
    }
    async getOverageInfo(userId) {
        const subscription = await this.getSubscription(userId);
        const stats = await this.getStorageStats(userId);
        const overageGB = await this.calculateOverage(userId);
        const charges = await this.calculateOverageCharges(userId);
        const OVERAGE_RATE_PER_GB = 60000;
        return {
            hasOverage: overageGB > 0,
            overageGB,
            charges,
            usedGB: stats.usedGB,
            quotaGB: stats.quotaGB,
            plan: subscription.plan,
            isUnlimited: stats.isUnlimited,
            ratePerGB: OVERAGE_RATE_PER_GB,
        };
    }
};
exports.SubscriptionService = SubscriptionService;
exports.SubscriptionService = SubscriptionService = SubscriptionService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(subscription_schema_1.Subscription.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__param(2, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        redis_service_1.RedisService])
], SubscriptionService);
//# sourceMappingURL=subscription.service.js.map