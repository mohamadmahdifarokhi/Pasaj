"use strict";
var StorageService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorageService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const content_schema_1 = require("../schemas/content.schema");
const redis_service_1 = require("../redis/redis.service");
const shared_1 = require("@pasaj/shared");
let StorageService = StorageService_1 = class StorageService {
    contentModel;
    redisService;
    logger = new common_1.Logger(StorageService_1.name);
    constructor(contentModel, redisService) {
        this.contentModel = contentModel;
        this.redisService = redisService;
    }
    async calculateStorageUsage(userId) {
        const cacheKey = redis_service_1.REDIS_KEY_PATTERNS.STORAGE_USAGE(userId);
        const cachedUsage = await this.redisService.get(cacheKey);
        if (cachedUsage) {
            this.logger.debug(`Storage usage for user ${userId} retrieved from cache: ${cachedUsage} bytes`);
            return parseInt(cachedUsage, 10);
        }
        const contents = await this.contentModel.find({ userId: new mongoose_2.Types.ObjectId(userId) });
        const totalSize = contents.reduce((sum, content) => sum + content.metadata.size, 0);
        await this.redisService.set(cacheKey, totalSize.toString(), redis_service_1.REDIS_TTL.STORAGE_USAGE);
        this.logger.debug(`Storage usage for user ${userId} calculated: ${totalSize} bytes`);
        return totalSize;
    }
    getStorageQuota(plan) {
        const quotaMap = {
            free: shared_1.STORAGE_QUOTA_GB.FREE * 1024 * 1024 * 1024,
            pro: shared_1.STORAGE_QUOTA_GB.GROWTH * 1024 * 1024 * 1024,
            enterprise: Infinity,
        };
        return quotaMap[plan];
    }
    async getStorageStats(userId, plan) {
        const usedBytes = await this.calculateStorageUsage(userId);
        const quotaBytes = this.getStorageQuota(plan);
        const isUnlimited = quotaBytes === Infinity;
        const usedGB = usedBytes / (1024 * 1024 * 1024);
        const quotaGB = isUnlimited ? -1 : quotaBytes / (1024 * 1024 * 1024);
        const percentageUsed = isUnlimited ? 0 : Math.min(100, (usedBytes / quotaBytes) * 100);
        const remainingBytes = isUnlimited ? Infinity : Math.max(0, quotaBytes - usedBytes);
        const remainingGB = isUnlimited ? -1 : remainingBytes / (1024 * 1024 * 1024);
        this.logger.debug(`Storage stats for user ${userId}: ${this.formatBytes(usedBytes)} / ${this.formatBytes(quotaBytes)} (${percentageUsed.toFixed(2)}%)`);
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
    async checkQuota(userId, fileSize, plan) {
        const currentUsage = await this.calculateStorageUsage(userId);
        const quota = this.getStorageQuota(plan);
        const newUsage = currentUsage + fileSize;
        const allowed = newUsage <= quota;
        let message;
        if (!allowed) {
            message = `Storage quota exceeded. Current usage: ${this.formatBytes(currentUsage)}, ` +
                `Quota: ${this.formatBytes(quota)}, ` +
                `File size: ${this.formatBytes(fileSize)}, ` +
                `Would exceed by: ${this.formatBytes(newUsage - quota)}`;
        }
        this.logger.debug(`Quota check for user ${userId}: ${allowed ? 'ALLOWED' : 'DENIED'} - ` +
            `${this.formatBytes(newUsage)} / ${this.formatBytes(quota)}`);
        return {
            allowed,
            currentUsage,
            quota,
            newUsage,
            message,
        };
    }
    async invalidateCache(userId) {
        const cacheKey = redis_service_1.REDIS_KEY_PATTERNS.STORAGE_USAGE(userId);
        await this.redisService.del(cacheKey);
        this.logger.debug(`Storage cache invalidated for user ${userId}`);
    }
    formatBytes(bytes) {
        if (bytes === 0)
            return '0 Bytes';
        if (bytes === Infinity)
            return 'Unlimited';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
    }
    async isNearQuota(userId, plan) {
        const stats = await this.getStorageStats(userId, plan);
        const threshold = 80;
        return {
            isNearQuota: !stats.isUnlimited && stats.percentageUsed >= threshold,
            percentageUsed: stats.percentageUsed,
            threshold,
        };
    }
};
exports.StorageService = StorageService;
exports.StorageService = StorageService = StorageService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        redis_service_1.RedisService])
], StorageService);
//# sourceMappingURL=storage.service.js.map