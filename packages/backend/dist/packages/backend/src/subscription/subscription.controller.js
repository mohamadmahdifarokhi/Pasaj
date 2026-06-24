"use strict";
var SubscriptionController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubscriptionController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const subscription_service_1 = require("./subscription.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
let SubscriptionController = SubscriptionController_1 = class SubscriptionController {
    subscriptionService;
    logger = new common_1.Logger(SubscriptionController_1.name);
    constructor(subscriptionService) {
        this.subscriptionService = subscriptionService;
    }
    async getSubscription(req) {
        const userId = req.user.userId || req.user.id;
        const subscription = await this.subscriptionService.getSubscription(userId);
        return {
            plan: subscription.plan,
            status: subscription.status,
            currentPeriodStart: subscription.currentPeriodStart,
            currentPeriodEnd: subscription.currentPeriodEnd,
            autoRenew: subscription.autoRenew,
            features: subscription.features,
        };
    }
    async getStorageStats(req) {
        const userId = req.user.userId || req.user.id;
        const stats = await this.subscriptionService.getStorageStats(userId);
        return stats;
    }
    async checkStorageWarning(req) {
        const userId = req.user.userId || req.user.id;
        const warning = await this.subscriptionService.isNearQuota(userId);
        return warning;
    }
    async getOverageInfo(req) {
        const userId = req.user.userId || req.user.id;
        const overageInfo = await this.subscriptionService.getOverageInfo(userId);
        return overageInfo;
    }
    async upgradeTier(req, plan) {
        const userId = req.user.userId || req.user.id;
        if (!plan) {
            throw new common_1.BadRequestException('Plan parameter is required');
        }
        const validPlans = ['free', 'starter', 'growth', 'enterprise'];
        if (!validPlans.includes(plan)) {
            throw new common_1.BadRequestException(`Invalid plan. Must be one of: ${validPlans.join(', ')}`);
        }
        const currentSubscription = await this.subscriptionService.getSubscription(userId);
        const tierOrder = { free: 0, starter: 1, growth: 2, enterprise: 3 };
        if (tierOrder[plan] <= tierOrder[currentSubscription.plan]) {
            throw new common_1.BadRequestException(`Cannot upgrade to ${plan}. Current plan ${currentSubscription.plan} is equal or higher.`);
        }
        this.logger.log(`User ${userId} requesting upgrade from ${currentSubscription.plan} to ${plan}`);
        const subscription = await this.subscriptionService.upgradeTier(userId, plan);
        return {
            success: true,
            message: `Successfully upgraded to ${plan} tier. New features and quota applied immediately.`,
            plan: subscription.plan,
            features: subscription.features,
        };
    }
    async downgradeTier(req, plan) {
        const userId = req.user.userId || req.user.id;
        if (!plan) {
            throw new common_1.BadRequestException('Plan parameter is required');
        }
        const validPlans = ['free', 'starter', 'growth', 'enterprise'];
        if (!validPlans.includes(plan)) {
            throw new common_1.BadRequestException(`Invalid plan. Must be one of: ${validPlans.join(', ')}`);
        }
        const currentSubscription = await this.subscriptionService.getSubscription(userId);
        const tierOrder = { free: 0, starter: 1, growth: 2, enterprise: 3 };
        if (tierOrder[plan] >= tierOrder[currentSubscription.plan]) {
            throw new common_1.BadRequestException(`Cannot downgrade to ${plan}. Current plan ${currentSubscription.plan} is equal or lower.`);
        }
        this.logger.log(`User ${userId} requesting downgrade from ${currentSubscription.plan} to ${plan}`);
        const subscription = await this.subscriptionService.downgradeTier(userId, plan);
        const stats = await this.subscriptionService.getStorageStats(userId);
        const exceedsQuota = !stats.isUnlimited && stats.usedBytes > stats.quotaBytes;
        return {
            success: true,
            message: exceedsQuota
                ? `Downgraded to ${plan} tier. Your existing content is maintained, but you cannot upload new content until you free up space or upgrade.`
                : `Successfully downgraded to ${plan} tier`,
            plan: subscription.plan,
            features: subscription.features,
            exceedsQuota,
            storageStats: exceedsQuota ? stats : undefined,
        };
    }
};
exports.SubscriptionController = SubscriptionController;
tslib_1.__decorate([
    (0, common_1.Get)(),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], SubscriptionController.prototype, "getSubscription", null);
tslib_1.__decorate([
    (0, common_1.Get)('storage'),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], SubscriptionController.prototype, "getStorageStats", null);
tslib_1.__decorate([
    (0, common_1.Get)('storage/warning'),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], SubscriptionController.prototype, "checkStorageWarning", null);
tslib_1.__decorate([
    (0, common_1.Get)('storage/overage'),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], SubscriptionController.prototype, "getOverageInfo", null);
tslib_1.__decorate([
    (0, common_1.Post)('upgrade'),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)('plan')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], SubscriptionController.prototype, "upgradeTier", null);
tslib_1.__decorate([
    (0, common_1.Post)('downgrade'),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)('plan')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], SubscriptionController.prototype, "downgradeTier", null);
exports.SubscriptionController = SubscriptionController = SubscriptionController_1 = tslib_1.__decorate([
    (0, common_1.Controller)('api/subscription'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__metadata("design:paramtypes", [subscription_service_1.SubscriptionService])
], SubscriptionController);
//# sourceMappingURL=subscription.controller.js.map