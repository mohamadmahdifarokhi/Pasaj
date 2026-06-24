"use strict";
var NotificationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const user_schema_1 = require("../schemas/user.schema");
const email_service_1 = require("../email/email.service");
let NotificationService = NotificationService_1 = class NotificationService {
    userModel;
    emailService;
    logger = new common_1.Logger(NotificationService_1.name);
    constructor(userModel, emailService) {
        this.userModel = userModel;
        this.emailService = emailService;
    }
    async sendNotification(payload) {
        this.logger.log(`Sending notification to user ${payload.userId}`);
        this.logger.log(`Type: ${payload.type}`);
        this.logger.log(`Title: ${payload.title}`);
        this.logger.log(`Message: ${payload.message}`);
        if (payload.data) {
            this.logger.log(`Data: ${JSON.stringify(payload.data)}`);
        }
        this.logger.log(`Notification sent successfully to user ${payload.userId}`);
    }
    async notifyVideoProcessingComplete(userId, contentId, contentTitle, processingTime) {
        await this.sendNotification({
            userId,
            type: 'video_processing_complete',
            title: 'Video Processing Complete',
            message: `Your video "${contentTitle}" has been processed successfully and is now ready to view.`,
            data: {
                contentId,
                contentTitle,
                processingTime,
                timestamp: new Date().toISOString(),
            },
        });
    }
    async notifyVideoProcessingFailed(userId, contentId, contentTitle, error) {
        await this.sendNotification({
            userId,
            type: 'video_processing_failed',
            title: 'Video Processing Failed',
            message: `Your video "${contentTitle}" could not be processed. Please try uploading again or contact support.`,
            data: {
                contentId,
                contentTitle,
                error,
                timestamp: new Date().toISOString(),
            },
        });
    }
    async notifyImportComplete(userId, importJobId, itemsImported, itemsFailed) {
        await this.sendNotification({
            userId,
            type: 'import_complete',
            title: 'Bulk Import Complete',
            message: `Your bulk import has completed. ${itemsImported} items imported successfully${itemsFailed > 0 ? `, ${itemsFailed} items failed` : ''}.`,
            data: {
                importJobId,
                itemsImported,
                itemsFailed,
                timestamp: new Date().toISOString(),
            },
        });
        try {
            const user = await this.userModel.findById(userId).select('email settings').lean();
            if (user?.email && user?.settings?.notifications?.email !== false) {
                await this.emailService.sendImportCompleteEmail(user.email, itemsImported, itemsFailed);
                this.logger.log(`Import complete email sent to user ${userId}`);
            }
        }
        catch (error) {
            this.logger.error(`Failed to send import complete email to user ${userId}`, error?.message);
        }
    }
    async notifyStorageWarning(userId, usagePercent, usedGB, totalGB) {
        await this.sendNotification({
            userId,
            type: 'storage_warning',
            title: 'Storage Quota Warning',
            message: `You have used ${usagePercent.toFixed(1)}% of your storage quota (${usedGB.toFixed(2)} GB of ${totalGB} GB). Consider upgrading your plan or deleting unused content.`,
            data: {
                usagePercent,
                usedGB,
                totalGB,
                timestamp: new Date().toISOString(),
            },
        });
        try {
            const user = await this.userModel.findById(userId).select('email settings').lean();
            if (user?.email && user?.settings?.notifications?.email !== false) {
                await this.emailService.sendStorageWarningEmail(user.email, usagePercent, usedGB, totalGB);
                this.logger.log(`Storage warning email sent to user ${userId}`);
            }
        }
        catch (error) {
            this.logger.error(`Failed to send storage warning email to user ${userId}`, error?.message);
        }
    }
};
exports.NotificationService = NotificationService;
exports.NotificationService = NotificationService = NotificationService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        email_service_1.EmailService])
], NotificationService);
//# sourceMappingURL=notification.service.js.map