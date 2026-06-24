"use strict";
var ImportController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const instagram_import_service_1 = require("./instagram-import.service");
const import_billing_service_1 = require("./import-billing.service");
const import_job_service_1 = require("./import-job.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const instagram_sync_service_1 = require("../scraper/instagram-sync.service");
const rabbitmq_service_1 = require("../queue/rabbitmq.service");
const sync_job_schema_1 = require("../scraper/sync-job.schema");
let ImportController = ImportController_1 = class ImportController {
    instagramImportService;
    importBillingService;
    importJobService;
    instagramSyncService;
    rabbitMQ;
    syncJobModel;
    logger = new common_1.Logger(ImportController_1.name);
    constructor(instagramImportService, importBillingService, importJobService, instagramSyncService, rabbitMQ, syncJobModel) {
        this.instagramImportService = instagramImportService;
        this.importBillingService = importBillingService;
        this.importJobService = importJobService;
        this.instagramSyncService = instagramSyncService;
        this.rabbitMQ = rabbitMQ;
        this.syncJobModel = syncJobModel;
    }
    async initiateImport(body) {
        const job = await this.instagramImportService.initiateImport(body.userId, body.instagramUsername, {
            contentTypes: body.contentTypes,
            dateRange: body.dateRange
                ? { start: new Date(body.dateRange.start), end: new Date(body.dateRange.end) }
                : undefined,
            maxItems: body.maxItems,
            includeCarousels: body.includeCarousels ?? true,
        }, body.subscriptionTier);
        const jobId = job._id.toString();
        this.logger.log(`Import initiated: ${jobId} for @${body.instagramUsername}`);
        return {
            jobId,
            message: `Import job started for @${body.instagramUsername}. Track progress at /api/imports/${jobId}`,
        };
    }
    async getImportStatus(jobId) {
        const job = await this.instagramImportService.getImportStatus(jobId);
        const progressPercentage = await this.instagramImportService.getProgressPercentage(jobId);
        return {
            job: {
                _id: job._id,
                status: job.status,
                progress: job.progress,
                source: job.source,
                sourceUsername: job.sourceUsername,
                startedAt: job.startedAt,
                completedAt: job.completedAt,
                createdAt: job.createdAt,
            },
            progressPercentage,
        };
    }
    async listImports(userId, status) {
        return this.instagramImportService.listImports(userId, status);
    }
    async cancelImport(jobId) {
        await this.instagramImportService.cancelImport(jobId);
        this.logger.log(`Import job ${jobId} cancelled`);
        return {
            cancelled: true,
            message: `Import job ${jobId} has been cancelled`,
        };
    }
    async getImportEstimate(postCountStr, contentTypesStr) {
        const postCount = parseInt(postCountStr || '0', 10);
        const contentTypes = (contentTypesStr || 'posts').split(',');
        return this.importBillingService.estimateImportCost(postCount, contentTypes);
    }
    async syncInstagram(req, body) {
        const userId = req.user.userId || req.user._id?.toString();
        const igUsername = body.instagramUsername || req.user.instagram?.username;
        const maxPosts = Math.min(body.maxPosts || 20, 100);
        if (!igUsername) {
            return { success: false, errorCode: 'NO_USERNAME', message: 'نام کاربری اینستاگرام مشخص نشده.' };
        }
        if (!this.instagramSyncService.isConfigured) {
            return { success: false, errorCode: 'NO_API_KEY', message: 'سرویس اینستاگرام تنظیم نشده.' };
        }
        const rawCol = this.syncJobModel.collection;
        const contentCol = this.syncJobModel.db.collection('content');
        const existingCount = await contentCol.countDocuments({ userId: new mongoose_2.Types.ObjectId(userId), source: 'instagram' });
        const estimate = this.instagramSyncService.estimateSyncCost(maxPosts, existingCount);
        const rawWalletCol = this.syncJobModel.db.collection('wallets');
        const wallet = await rawWalletCol.findOne({ userId: new mongoose_2.Types.ObjectId(userId) });
        const balance = wallet?.balance || 0;
        if (balance < estimate.estimatedCostIRR) {
            return {
                success: false, errorCode: 'INSUFFICIENT_BALANCE',
                message: `موجودی کیف پول کافی نیست. موجودی: ${balance.toLocaleString('fa-IR')} ریال — حداقل ${estimate.estimatedCostIRR.toLocaleString('fa-IR')} ریال نیاز است.`,
                balance, requiredBalance: estimate.estimatedCostIRR,
            };
        }
        const existingJob = await rawCol.findOne({ userId: new mongoose_2.Types.ObjectId(userId), status: { $in: ['queued', 'running'] } });
        if (existingJob) {
            return { success: true, jobId: existingJob._id.toString(), message: 'سینک قبلی در حال اجراست', status: existingJob.status };
        }
        const job = await rawCol.insertOne({
            userId: new mongoose_2.Types.ObjectId(userId), instagramUsername: igUsername, maxPosts,
            status: 'queued', totalPosts: 0, processedPosts: 0, importedPosts: 0, updatedPosts: 0,
            skippedPosts: 0, errorPosts: 0, requestsUsed: 0, totalCostIRR: 0, progressLog: [],
            provider: this.instagramSyncService.isHikerApiConfigured ? 'hikerapi' : 'apify',
            createdAt: new Date(), updatedAt: new Date(),
        });
        const jobId = job.insertedId.toString();
        await this.rabbitMQ.publish(rabbitmq_service_1.QUEUES.INSTAGRAM_SYNC, { jobId });
        this.logger.log(`Sync job queued: ${jobId} for @${igUsername}`);
        return { success: true, jobId, message: 'سینک شروع شد', status: 'queued', estimatedCost: estimate.estimatedCostIRR };
    }
    async getSyncProgress(jobId, req) {
        if (!mongoose_2.Types.ObjectId.isValid(jobId))
            return { success: false, message: 'شناسه نامعتبر' };
        const rawCol = this.syncJobModel.collection;
        const job = await rawCol.findOne({ _id: new mongoose_2.Types.ObjectId(jobId) });
        if (!job)
            return { success: false, message: 'جاب یافت نشد' };
        const userId = req.user.userId || req.user._id?.toString();
        if (job.userId.toString() !== userId)
            return { success: false, message: 'دسترسی غیرمجاز' };
        return {
            success: true, jobId, status: job.status,
            totalPosts: job.totalPosts, processedPosts: job.processedPosts,
            importedPosts: job.importedPosts, updatedPosts: job.updatedPosts,
            skippedPosts: job.skippedPosts, errorPosts: job.errorPosts,
            requestsUsed: job.requestsUsed, totalCostIRR: job.totalCostIRR,
            provider: job.provider, progressLog: (job.progressLog || []).slice(-20),
            errorMessage: job.errorMessage, startedAt: job.startedAt, completedAt: job.completedAt,
            percentage: job.totalPosts > 0 ? Math.round((job.processedPosts / job.totalPosts) * 100) : 0,
        };
    }
    async estimateSyncCost(req, maxPostsStr) {
        const userId = req.user.userId || req.user._id?.toString();
        const maxPosts = Math.min(parseInt(maxPostsStr || '20', 10), 100);
        const contentCol = this.syncJobModel.db.collection('content');
        const existingCount = await contentCol.countDocuments({ userId: new mongoose_2.Types.ObjectId(userId), source: 'instagram' });
        const estimate = this.instagramSyncService.estimateSyncCost(maxPosts, existingCount);
        return { ...estimate, existingPosts: existingCount, maxPosts, provider: this.instagramSyncService.isHikerApiConfigured ? 'HikerAPI' : 'Apify' };
    }
};
exports.ImportController = ImportController;
tslib_1.__decorate([
    (0, common_1.Post)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ImportController.prototype, "initiateImport", null);
tslib_1.__decorate([
    (0, common_1.Get)(':jobId'),
    tslib_1.__param(0, (0, common_1.Param)('jobId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ImportController.prototype, "getImportStatus", null);
tslib_1.__decorate([
    (0, common_1.Get)(),
    tslib_1.__param(0, (0, common_1.Query)('userId')),
    tslib_1.__param(1, (0, common_1.Query)('status')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ImportController.prototype, "listImports", null);
tslib_1.__decorate([
    (0, common_1.Delete)(':jobId'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('jobId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ImportController.prototype, "cancelImport", null);
tslib_1.__decorate([
    (0, common_1.Get)('estimate'),
    tslib_1.__param(0, (0, common_1.Query)('postCount')),
    tslib_1.__param(1, (0, common_1.Query)('contentTypes')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ImportController.prototype, "getImportEstimate", null);
tslib_1.__decorate([
    (0, common_1.Post)('sync'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ImportController.prototype, "syncInstagram", null);
tslib_1.__decorate([
    (0, common_1.Get)('sync/progress/:jobId'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('jobId')),
    tslib_1.__param(1, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ImportController.prototype, "getSyncProgress", null);
tslib_1.__decorate([
    (0, common_1.Get)('sync/estimate'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Query)('maxPosts')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ImportController.prototype, "estimateSyncCost", null);
exports.ImportController = ImportController = ImportController_1 = tslib_1.__decorate([
    (0, common_1.Controller)('api/imports'),
    tslib_1.__param(5, (0, mongoose_1.InjectModel)(sync_job_schema_1.SyncJob.name)),
    tslib_1.__metadata("design:paramtypes", [instagram_import_service_1.InstagramImportService,
        import_billing_service_1.ImportBillingService,
        import_job_service_1.ImportJobService,
        instagram_sync_service_1.InstagramSyncService,
        rabbitmq_service_1.RabbitMQService,
        mongoose_2.Model])
], ImportController);
//# sourceMappingURL=import.controller.js.map