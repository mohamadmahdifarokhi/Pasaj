"use strict";
var VerificationReviewProcessor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.VerificationReviewProcessor = void 0;
const tslib_1 = require("tslib");
const bull_1 = require("@nestjs/bull");
const common_1 = require("@nestjs/common");
let VerificationReviewProcessor = VerificationReviewProcessor_1 = class VerificationReviewProcessor {
    logger = new common_1.Logger(VerificationReviewProcessor_1.name);
    async handleVerificationReview(job) {
        this.logger.log(`Processing verification review job ${job.id}`);
        const { requestId, userId, instagramUsername, screenshotUrl, submittedAt } = job.data;
        try {
            const hoursSinceSubmission = (Date.now() - submittedAt.getTime()) / (1000 * 60 * 60);
            this.logger.log(`Verification review queued for user ${userId}, Instagram: ${instagramUsername}`);
            this.logger.log(`Screenshot URL: ${screenshotUrl}`);
            this.logger.log(`Hours since submission: ${hoursSinceSubmission.toFixed(2)}`);
            this.logger.log(`Verification review job ${job.id} queued successfully`);
            if (hoursSinceSubmission > 20) {
                this.logger.warn(`Verification review ${requestId} approaching SLA deadline (${hoursSinceSubmission.toFixed(2)} hours)`);
            }
            return {
                success: true,
                requestId,
                queuedAt: new Date(),
            };
        }
        catch (error) {
            this.logger.error(`Failed to process verification review job ${job.id}: ${error.message}`, error.stack);
            throw error;
        }
    }
    async handleCompleted(job) {
        this.logger.log(`Verification review job ${job.id} completed`);
    }
    async handleFailed(job) {
        this.logger.error(`Verification review job ${job.id} failed`);
    }
};
exports.VerificationReviewProcessor = VerificationReviewProcessor;
tslib_1.__decorate([
    (0, bull_1.Process)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], VerificationReviewProcessor.prototype, "handleVerificationReview", null);
tslib_1.__decorate([
    (0, bull_1.Process)('completed'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], VerificationReviewProcessor.prototype, "handleCompleted", null);
tslib_1.__decorate([
    (0, bull_1.Process)('failed'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], VerificationReviewProcessor.prototype, "handleFailed", null);
exports.VerificationReviewProcessor = VerificationReviewProcessor = VerificationReviewProcessor_1 = tslib_1.__decorate([
    (0, bull_1.Processor)('verification-review')
], VerificationReviewProcessor);
//# sourceMappingURL=verification-review.processor.js.map