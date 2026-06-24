"use strict";
var ScraperController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScraperController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const scraper_service_1 = require("./scraper.service");
const server_communication_service_1 = require("./server-communication.service");
const import_job_service_1 = require("../import/import-job.service");
let ScraperController = ScraperController_1 = class ScraperController {
    scraperService;
    serverCommunicationService;
    configService;
    importJobService;
    logger = new common_1.Logger(ScraperController_1.name);
    constructor(scraperService, serverCommunicationService, configService, importJobService) {
        this.scraperService = scraperService;
        this.serverCommunicationService = serverCommunicationService;
        this.configService = configService;
        this.importJobService = importJobService;
    }
    async receiveContentSync(apiKey, payload) {
        this.validateInternalApiKey(apiKey);
        this.logger.log(`Received content sync request for content ${payload.contentId}`);
        const success = await this.scraperService.replicateContentFromIran(payload);
        return {
            success,
            message: success
                ? `Content ${payload.contentId} replicated successfully`
                : `Failed to replicate content ${payload.contentId}`,
        };
    }
    async receiveReplicationJob(apiKey, job) {
        this.validateInternalApiKey(apiKey);
        this.logger.log(`Received replication job for content ${job.contentId}`);
        this.scraperService.processReplicationJob(job).catch((error) => {
            this.logger.error(`Async replication job failed for content ${job.contentId}: ${error.message}`);
        });
        return {
            accepted: true,
            jobId: job.contentId,
        };
    }
    async receiveReplicationComplete(apiKey, result) {
        this.validateInternalApiKey(apiKey);
        this.logger.log(`Received replication completion for content ${result.contentId}: ${result.success ? 'success' : 'failed'}`);
        return { received: true };
    }
    async getPendingJobs(apiKey) {
        this.validateInternalApiKey(apiKey);
        return [];
    }
    async updateImportJobProgress(apiKey, jobId, progress) {
        this.validateInternalApiKey(apiKey);
        this.logger.log(`Import job ${jobId} progress: ${progress.completed} completed, ${progress.failed} failed`);
        await this.importJobService.updateProgress(jobId, {
            completed: progress.completed,
            failed: progress.failed,
            currentItem: progress.currentItem,
        });
        return { updated: true };
    }
    async completeImportJob(apiKey, jobId, summary) {
        this.validateInternalApiKey(apiKey);
        this.logger.log(`Import job ${jobId} completed: ${summary.completed}/${summary.total} items`);
        await this.importJobService.updateProgress(jobId, {
            total: summary.total,
            completed: summary.completed,
            failed: summary.failed,
        });
        await this.importJobService.updateStatus(jobId, 'completed');
        return { updated: true };
    }
    async failImportJob(apiKey, jobId, body) {
        this.validateInternalApiKey(apiKey);
        this.logger.error(`Import job ${jobId} failed: ${body.error}`);
        await this.importJobService.updateStatus(jobId, 'failed');
        await this.importJobService.addError(jobId, {
            item: jobId,
            error: body.error,
        });
        return { updated: true };
    }
    async receiveInstagramImportJob(apiKey, payload) {
        this.validateInternalApiKey(apiKey);
        this.logger.log(`Received Instagram import job ${payload.jobId} for @${payload.sourceUsername}`);
        this.scraperService
            .scrapeAndProcessInstagramAccount({
            id: payload.jobId,
            userId: payload.userId,
            source: 'instagram',
            sourceUsername: payload.sourceUsername,
            options: {
                contentTypes: payload.options.contentTypes,
                dateRange: payload.options.dateRange
                    ? {
                        start: new Date(payload.options.dateRange.start),
                        end: new Date(payload.options.dateRange.end),
                    }
                    : undefined,
                maxItems: payload.options.maxItems,
                includeCarousels: payload.options.includeCarousels,
            },
            status: 'processing',
            progress: { total: 0, completed: 0, failed: 0 },
            items: [],
            errors: [],
            server: 'foreign',
            createdAt: new Date(),
        })
            .catch((error) => {
            this.logger.error(`Instagram import job ${payload.jobId} failed: ${error instanceof Error ? error.message : String(error)}`);
        });
        return { accepted: true, jobId: payload.jobId };
    }
    getHealth() {
        return {
            status: 'ok',
            server: this.configService.get('SERVER_ROLE') || 'unknown',
            timestamp: new Date().toISOString(),
        };
    }
    validateInternalApiKey(apiKey) {
        const expectedKey = this.configService.get('INTERNAL_API_KEY') || '';
        if (!expectedKey) {
            this.logger.warn('INTERNAL_API_KEY is not configured');
            return;
        }
        if (!apiKey || apiKey !== expectedKey) {
            throw new common_1.UnauthorizedException('Invalid internal API key');
        }
    }
};
exports.ScraperController = ScraperController;
tslib_1.__decorate([
    (0, common_1.Post)('content/sync'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Headers)('x-internal-api-key')),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ScraperController.prototype, "receiveContentSync", null);
tslib_1.__decorate([
    (0, common_1.Post)('replication/jobs'),
    (0, common_1.HttpCode)(common_1.HttpStatus.ACCEPTED),
    tslib_1.__param(0, (0, common_1.Headers)('x-internal-api-key')),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ScraperController.prototype, "receiveReplicationJob", null);
tslib_1.__decorate([
    (0, common_1.Post)('replication/complete'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Headers)('x-internal-api-key')),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ScraperController.prototype, "receiveReplicationComplete", null);
tslib_1.__decorate([
    (0, common_1.Get)('replication/jobs/pending'),
    tslib_1.__param(0, (0, common_1.Headers)('x-internal-api-key')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ScraperController.prototype, "getPendingJobs", null);
tslib_1.__decorate([
    (0, common_1.Patch)('import-jobs/:jobId/progress'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Headers)('x-internal-api-key')),
    tslib_1.__param(1, (0, common_1.Param)('jobId')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ScraperController.prototype, "updateImportJobProgress", null);
tslib_1.__decorate([
    (0, common_1.Post)('import-jobs/:jobId/complete'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Headers)('x-internal-api-key')),
    tslib_1.__param(1, (0, common_1.Param)('jobId')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ScraperController.prototype, "completeImportJob", null);
tslib_1.__decorate([
    (0, common_1.Post)('import-jobs/:jobId/fail'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Headers)('x-internal-api-key')),
    tslib_1.__param(1, (0, common_1.Param)('jobId')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ScraperController.prototype, "failImportJob", null);
tslib_1.__decorate([
    (0, common_1.Post)('import-jobs/instagram'),
    (0, common_1.HttpCode)(common_1.HttpStatus.ACCEPTED),
    tslib_1.__param(0, (0, common_1.Headers)('x-internal-api-key')),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ScraperController.prototype, "receiveInstagramImportJob", null);
tslib_1.__decorate([
    (0, common_1.Get)('health'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Object)
], ScraperController.prototype, "getHealth", null);
exports.ScraperController = ScraperController = ScraperController_1 = tslib_1.__decorate([
    (0, common_1.Controller)('api/internal'),
    tslib_1.__metadata("design:paramtypes", [scraper_service_1.ScraperService,
        server_communication_service_1.ServerCommunicationService,
        config_1.ConfigService,
        import_job_service_1.ImportJobService])
], ScraperController);
//# sourceMappingURL=scraper.controller.js.map