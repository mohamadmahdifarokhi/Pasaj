"use strict";
var StorageController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorageController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const storage_service_1 = require("./storage.service");
const storage_abstraction_service_1 = require("./storage-abstraction.service");
const media_download_service_1 = require("./media-download.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_role_guard_1 = require("../auth/guards/admin-role.guard");
let StorageController = StorageController_1 = class StorageController {
    storageService;
    storageAbstraction;
    mediaDownload;
    logger = new common_1.Logger(StorageController_1.name);
    constructor(storageService, storageAbstraction, mediaDownload) {
        this.storageService = storageService;
        this.storageAbstraction = storageAbstraction;
        this.mediaDownload = mediaDownload;
    }
    async getStorageUsage(req) {
        const userId = req.user.userId;
        const plan = req.user.subscription?.plan || 'free';
        this.logger.log(`Getting storage usage for user ${userId} (plan: ${plan})`);
        const stats = await this.storageService.getStorageStats(userId, plan);
        const formatted = {
            used: this.storageService.formatBytes(stats.usedBytes),
            quota: this.storageService.formatBytes(stats.quotaBytes),
            remaining: this.storageService.formatBytes(stats.remainingBytes),
        };
        return {
            ...stats,
            formatted,
        };
    }
    async getQuotaWarning(req) {
        const userId = req.user.userId;
        const plan = req.user.subscription?.plan || 'free';
        this.logger.log(`Checking quota warning for user ${userId} (plan: ${plan})`);
        const warning = await this.storageService.isNearQuota(userId, plan);
        let message;
        if (warning.isNearQuota) {
            message = `Warning: You have used ${warning.percentageUsed.toFixed(1)}% of your storage quota. Consider upgrading your plan or deleting unused content.`;
        }
        else {
            message = `You have used ${warning.percentageUsed.toFixed(1)}% of your storage quota.`;
        }
        return {
            ...warning,
            message,
        };
    }
    async getSystemStatus() {
        return this.storageAbstraction.getSystemStatus();
    }
    async downloadMedia(req) {
        const userId = req.user.userId;
        const result = await this.mediaDownload.downloadAllForUser(userId);
        return {
            success: true,
            message: `دانلود کامل شد: ${result.downloaded} فایل ذخیره شد`,
            ...result,
        };
    }
    async getLocalStats(req) {
        return this.mediaDownload.getStorageStats(req.user.userId);
    }
};
exports.StorageController = StorageController;
tslib_1.__decorate([
    (0, common_1.Get)('usage'),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], StorageController.prototype, "getStorageUsage", null);
tslib_1.__decorate([
    (0, common_1.Get)('quota-warning'),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], StorageController.prototype, "getQuotaWarning", null);
tslib_1.__decorate([
    (0, common_1.Get)('system-status'),
    (0, common_1.UseGuards)(admin_role_guard_1.AdminRoleGuard),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], StorageController.prototype, "getSystemStatus", null);
tslib_1.__decorate([
    (0, common_1.Post)('download-media'),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], StorageController.prototype, "downloadMedia", null);
tslib_1.__decorate([
    (0, common_1.Get)('local-stats'),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], StorageController.prototype, "getLocalStats", null);
exports.StorageController = StorageController = StorageController_1 = tslib_1.__decorate([
    (0, common_1.Controller)('storage'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__metadata("design:paramtypes", [storage_service_1.StorageService,
        storage_abstraction_service_1.StorageAbstractionService,
        media_download_service_1.MediaDownloadService])
], StorageController);
//# sourceMappingURL=storage.controller.js.map