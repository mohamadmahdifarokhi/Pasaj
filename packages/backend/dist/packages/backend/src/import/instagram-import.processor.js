"use strict";
var InstagramImportProcessor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InstagramImportProcessor = void 0;
const tslib_1 = require("tslib");
const bull_1 = require("@nestjs/bull");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const import_job_service_1 = require("./import-job.service");
const import_billing_service_1 = require("./import-billing.service");
const email_service_1 = require("../email/email.service");
const server_communication_service_1 = require("../scraper/server-communication.service");
const wallet_service_1 = require("../wallet/wallet.service");
const rabbitmq_service_1 = require("../queue/rabbitmq.service");
let InstagramImportProcessor = InstagramImportProcessor_1 = class InstagramImportProcessor {
    importJobService;
    importBillingService;
    emailService;
    serverCommunicationService;
    walletService;
    rabbitMQService;
    userModel;
    contentModel;
    logger = new common_1.Logger(InstagramImportProcessor_1.name);
    constructor(importJobService, importBillingService, emailService, serverCommunicationService, walletService, rabbitMQService, userModel, contentModel) {
        this.importJobService = importJobService;
        this.importBillingService = importBillingService;
        this.emailService = emailService;
        this.serverCommunicationService = serverCommunicationService;
        this.walletService = walletService;
        this.rabbitMQService = rabbitMQService;
        this.userModel = userModel;
        this.contentModel = contentModel;
    }
    async handleScrapeInstagram(job) {
        const { jobId, userId, instagramUsername, options } = job.data;
        const attemptNumber = job.attemptsMade + 1;
        this.logger.log(`Processing instagram-import job ${jobId} for @${instagramUsername} ` +
            `(attempt ${attemptNumber})`);
        await this.importJobService.updateStatus(jobId, 'processing');
        try {
            await this.runImportWithProgressTracking(job, jobId, userId, instagramUsername, options);
            await this.importJobService.updateStatus(jobId, 'completed');
            const completedJob = await this.importJobService.getImportJob(jobId);
            if (completedJob.progress.completed > 0) {
                await this.rabbitMQService.publish(rabbitmq_service_1.QUEUES.WALLET_CHARGE, {
                    userId,
                    jobId,
                    itemsImported: completedJob.progress.completed,
                    referenceType: 'import_job',
                });
                await this.rabbitMQService.publish(rabbitmq_service_1.QUEUES.CONTENT_LINK_REMINDER, {
                    userId,
                    jobId,
                    importedCount: completedJob.progress.completed,
                    message: 'محتوای وارد شده هنوز به محصولی لینک نشده‌اند — توصیه می‌شود لینک کنید.',
                });
            }
            await this.sendCompletionEmail(jobId, userId);
            this.logger.log(`Instagram import job ${jobId} completed successfully`);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.logger.error(`Instagram import job ${jobId} failed (attempt ${attemptNumber}): ${errorMessage}`);
            const maxAttempts = job.opts.attempts ?? 3;
            if (attemptNumber >= maxAttempts) {
                await this.importJobService.updateStatus(jobId, 'failed');
                await this.importJobService.addError(jobId, {
                    item: instagramUsername,
                    error: errorMessage,
                });
                await this.sendFailureEmail(jobId, userId, errorMessage);
            }
            throw error;
        }
    }
    async runImportWithProgressTracking(job, jobId, userId, instagramUsername, options) {
        const dispatched = await this.serverCommunicationService.dispatchInstagramImportJob({
            jobId,
            userId,
            sourceUsername: instagramUsername,
            options: {
                contentTypes: options.contentTypes,
                dateRange: options.dateRange
                    ? { start: new Date(options.dateRange.start), end: new Date(options.dateRange.end) }
                    : undefined,
                maxItems: options.maxItems,
                includeCarousels: options.includeCarousels,
            },
        });
        if (!dispatched) {
            throw new Error(`Failed to dispatch import job ${jobId} to foreign server. ` +
                'The foreign server may be unavailable. Will retry.');
        }
        await this.pollImportJobUntilComplete(jobId);
    }
    async pollImportJobUntilComplete(jobId) {
        const MAX_WAIT_MS = 30 * 60 * 1000;
        const POLL_INTERVAL_MS = 5000;
        const start = Date.now();
        while (Date.now() - start < MAX_WAIT_MS) {
            const job = await this.importJobService.getImportJob(jobId);
            if (job.status === 'completed' || job.status === 'failed') {
                this.logger.log(`Import job ${jobId} reached terminal status: ${job.status}`);
                return;
            }
            if (job.status === 'cancelled') {
                throw new Error(`Import job ${jobId} was cancelled`);
            }
            const pct = this.importJobService.getProgressPercentage(job);
            this.logger.debug(`Import job ${jobId} progress: ${pct}% ` +
                `(${job.progress.completed} done, ${job.progress.failed} failed, ` +
                `${job.progress.total} total)`);
            await this.sleep(POLL_INTERVAL_MS);
        }
        throw new Error(`Import job ${jobId} timed out after 30 minutes. Will be retried.`);
    }
    async sendCompletionEmail(jobId, userId) {
        try {
            const user = await this.userModel.findById(userId).lean();
            if (!user?.email)
                return;
            const job = await this.importJobService.getImportJob(jobId);
            const { completed, failed } = job.progress;
            await this.emailService.sendImportCompleteEmail(user.email, completed, failed);
            this.logger.log(`Sent import completion email to ${user.email} for job ${jobId}`);
        }
        catch (error) {
            this.logger.error(`Failed to send completion email for job ${jobId}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    async sendFailureEmail(jobId, userId, errorMessage) {
        try {
            const user = await this.userModel.findById(userId).lean();
            if (!user?.email)
                return;
            await this.emailService.sendImportCompleteEmail(user.email, 0, 0);
            this.logger.log(`Sent import failure email to ${user.email} for job ${jobId}`);
        }
        catch (error) {
            this.logger.error(`Failed to send failure email for job ${jobId}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
};
exports.InstagramImportProcessor = InstagramImportProcessor;
tslib_1.__decorate([
    (0, bull_1.Process)('scrape-instagram'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], InstagramImportProcessor.prototype, "handleScrapeInstagram", null);
exports.InstagramImportProcessor = InstagramImportProcessor = InstagramImportProcessor_1 = tslib_1.__decorate([
    (0, bull_1.Processor)('instagram-import'),
    tslib_1.__param(3, (0, common_1.Inject)((0, common_1.forwardRef)(() => server_communication_service_1.ServerCommunicationService))),
    tslib_1.__param(6, (0, mongoose_1.InjectModel)('User')),
    tslib_1.__param(7, (0, mongoose_1.InjectModel)('Content')),
    tslib_1.__metadata("design:paramtypes", [import_job_service_1.ImportJobService,
        import_billing_service_1.ImportBillingService,
        email_service_1.EmailService,
        server_communication_service_1.ServerCommunicationService,
        wallet_service_1.WalletService,
        rabbitmq_service_1.RabbitMQService,
        mongoose_2.Model,
        mongoose_2.Model])
], InstagramImportProcessor);
//# sourceMappingURL=instagram-import.processor.js.map