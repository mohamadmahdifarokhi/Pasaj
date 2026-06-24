"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorageQuotaGuard = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const subscription_service_1 = require("../subscription.service");
let StorageQuotaGuard = class StorageQuotaGuard {
    subscriptionService;
    constructor(subscriptionService) {
        this.subscriptionService = subscriptionService;
    }
    async canActivate(context) {
        const request = context.switchToHttp().getRequest();
        const userId = request.user?.userId || request.user?.id;
        if (!userId) {
            throw new common_1.ForbiddenException('User not authenticated');
        }
        let totalFileSize = 0;
        if (request.body?.fileSize) {
            totalFileSize = request.body.fileSize;
        }
        else if (request.body?.files && Array.isArray(request.body.files)) {
            totalFileSize = request.body.files.reduce((sum, file) => sum + (file.fileSize || 0), 0);
        }
        if (totalFileSize === 0) {
            return true;
        }
        const quotaCheck = await this.subscriptionService.enforceStorageQuota(userId, totalFileSize);
        if (!quotaCheck.allowed) {
            throw new common_1.ForbiddenException(quotaCheck.message);
        }
        request.quotaCheck = quotaCheck;
        return true;
    }
};
exports.StorageQuotaGuard = StorageQuotaGuard;
exports.StorageQuotaGuard = StorageQuotaGuard = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [subscription_service_1.SubscriptionService])
], StorageQuotaGuard);
//# sourceMappingURL=storage-quota.guard.js.map