"use strict";
var StorageQuotaMonitorService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorageQuotaMonitorService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const user_schema_1 = require("../schemas/user.schema");
const subscription_service_1 = require("./subscription.service");
const notification_service_1 = require("../notifications/notification.service");
const redis_service_1 = require("../redis/redis.service");
let StorageQuotaMonitorService = StorageQuotaMonitorService_1 = class StorageQuotaMonitorService {
    userModel;
    subscriptionService;
    notificationService;
    redisService;
    logger = new common_1.Logger(StorageQuotaMonitorService_1.name);
    WARNING_THRESHOLD = 80;
    constructor(userModel, subscriptionService, notificationService, redisService) {
        this.userModel = userModel;
        this.subscriptionService = subscriptionService;
        this.notificationService = notificationService;
        this.redisService = redisService;
    }
    async checkUserStorageQuota(userId) {
        try {
            const notificationKey = redis_service_1.REDIS_KEY_PATTERNS.STORAGE_WARNING_SENT(userId);
            const alreadyNotified = await this.redisService.get(notificationKey);
            if (alreadyNotified) {
                this.logger.debug(`User ${userId} already notified about storage quota in last 24 hours`);
                return {
                    checked: true,
                    isNearQuota: true,
                    percentageUsed: parseFloat(alreadyNotified),
                    notificationSent: false,
                };
            }
            const quotaStatus = await this.subscriptionService.isNearQuota(userId);
            if (quotaStatus.isNearQuota) {
                const stats = await this.subscriptionService.getStorageStats(userId);
                await this.notificationService.notifyStorageWarning(userId, stats.percentageUsed, stats.usedGB, stats.quotaGB);
                await this.redisService.set(notificationKey, stats.percentageUsed.toString(), 24 * 60 * 60);
                this.logger.log(`Storage warning notification sent to user ${userId}: ` +
                    `${stats.percentageUsed.toFixed(2)}% used (${stats.usedGB.toFixed(2)} GB / ${stats.quotaGB} GB)`);
                return {
                    checked: true,
                    isNearQuota: true,
                    percentageUsed: stats.percentageUsed,
                    notificationSent: true,
                };
            }
            return {
                checked: true,
                isNearQuota: false,
                percentageUsed: quotaStatus.percentageUsed,
                notificationSent: false,
            };
        }
        catch (error) {
            this.logger.error(`Error checking storage quota for user ${userId}:`, error);
            return {
                checked: false,
                isNearQuota: false,
                percentageUsed: 0,
                notificationSent: false,
            };
        }
    }
    async checkAllUsersStorageQuota() {
        this.logger.log('Starting storage quota check for all users');
        const users = await this.userModel.find({}).select('_id').lean();
        let totalChecked = 0;
        let usersNearQuota = 0;
        let notificationsSent = 0;
        let errors = 0;
        for (const user of users) {
            const result = await this.checkUserStorageQuota(user._id.toString());
            if (result.checked) {
                totalChecked++;
                if (result.isNearQuota) {
                    usersNearQuota++;
                    if (result.notificationSent) {
                        notificationsSent++;
                    }
                }
            }
            else {
                errors++;
            }
        }
        this.logger.log(`Storage quota check completed: ${totalChecked} users checked, ` +
            `${usersNearQuota} near quota, ${notificationsSent} notifications sent, ${errors} errors`);
        return {
            totalChecked,
            usersNearQuota,
            notificationsSent,
            errors,
        };
    }
    async checkStorageAfterUpload(userId) {
        this.logger.debug(`Checking storage quota after upload for user ${userId}`);
        await this.checkUserStorageQuota(userId);
    }
    async clearNotificationFlag(userId) {
        const notificationKey = redis_service_1.REDIS_KEY_PATTERNS.STORAGE_WARNING_SENT(userId);
        await this.redisService.del(notificationKey);
        this.logger.debug(`Storage warning notification flag cleared for user ${userId}`);
    }
};
exports.StorageQuotaMonitorService = StorageQuotaMonitorService;
exports.StorageQuotaMonitorService = StorageQuotaMonitorService = StorageQuotaMonitorService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        subscription_service_1.SubscriptionService,
        notification_service_1.NotificationService,
        redis_service_1.RedisService])
], StorageQuotaMonitorService);
//# sourceMappingURL=storage-quota-monitor.service.js.map