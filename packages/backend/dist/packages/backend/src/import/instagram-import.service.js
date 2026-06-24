"use strict";
var InstagramImportService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InstagramImportService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const bull_1 = require("@nestjs/bull");
const import_job_service_1 = require("./import-job.service");
let InstagramImportService = InstagramImportService_1 = class InstagramImportService {
    importJobService;
    importQueue;
    logger = new common_1.Logger(InstagramImportService_1.name);
    constructor(importJobService, importQueue) {
        this.importJobService = importJobService;
        this.importQueue = importQueue;
    }
    async initiateImport(userId, instagramUsername, options, subscriptionTier) {
        if (subscriptionTier !== 'growth' && subscriptionTier !== 'enterprise') {
            throw new common_1.ForbiddenException('Bulk import is only available for Growth and Enterprise subscription tiers.');
        }
        this.logger.log(`Initiating Instagram import for @${instagramUsername} by user ${userId}`);
        const job = await this.importJobService.createImportJob(userId, 'instagram', instagramUsername, {
            contentTypes: options.contentTypes,
            dateRange: options.dateRange,
            maxItems: options.maxItems,
            includeCarousels: options.includeCarousels ?? true,
        }, 'foreign');
        const jobId = job._id.toString();
        await this.importQueue.add('scrape-instagram', {
            jobId,
            userId,
            instagramUsername,
            options: {
                contentTypes: options.contentTypes,
                dateRange: options.dateRange,
                maxItems: options.maxItems,
                includeCarousels: options.includeCarousels ?? true,
            },
        }, {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 5000,
            },
            removeOnComplete: false,
            removeOnFail: false,
        });
        this.logger.log(`Import job ${jobId} created and enqueued for @${instagramUsername}`);
        return job;
    }
    async getImportStatus(jobId) {
        return this.importJobService.getImportJob(jobId);
    }
    async listImports(userId, status) {
        return this.importJobService.listImportJobs(userId, status);
    }
    async cancelImport(jobId) {
        this.logger.log(`Cancelling import job ${jobId}`);
        const bullJob = await this.importQueue.getJob(jobId);
        if (bullJob) {
            const state = await bullJob.getState();
            if (state === 'waiting' || state === 'delayed') {
                await bullJob.remove();
                this.logger.log(`Removed import job ${jobId} from queue`);
            }
        }
        return this.importJobService.cancelImportJob(jobId);
    }
    async getProgressPercentage(jobId) {
        const job = await this.importJobService.getImportJob(jobId);
        return this.importJobService.getProgressPercentage(job);
    }
};
exports.InstagramImportService = InstagramImportService;
exports.InstagramImportService = InstagramImportService = InstagramImportService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(1, (0, bull_1.InjectQueue)('instagram-import')),
    tslib_1.__metadata("design:paramtypes", [import_job_service_1.ImportJobService, Object])
], InstagramImportService);
//# sourceMappingURL=instagram-import.service.js.map