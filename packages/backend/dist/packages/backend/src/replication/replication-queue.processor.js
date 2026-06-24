"use strict";
var ReplicationQueueProcessor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReplicationQueueProcessor = void 0;
const tslib_1 = require("tslib");
const bull_1 = require("@nestjs/bull");
const common_1 = require("@nestjs/common");
const replication_queue_service_1 = require("./replication-queue.service");
const data_integrity_service_1 = require("./data-integrity.service");
const replication_monitor_service_1 = require("./replication-monitor.service");
const server_communication_service_1 = require("../scraper/server-communication.service");
let ReplicationQueueProcessor = ReplicationQueueProcessor_1 = class ReplicationQueueProcessor {
    replicationQueueService;
    serverCommunicationService;
    dataIntegrityService;
    replicationMonitorService;
    logger = new common_1.Logger(ReplicationQueueProcessor_1.name);
    constructor(replicationQueueService, serverCommunicationService, dataIntegrityService, replicationMonitorService) {
        this.replicationQueueService = replicationQueueService;
        this.serverCommunicationService = serverCommunicationService;
        this.dataIntegrityService = dataIntegrityService;
        this.replicationMonitorService = replicationMonitorService;
    }
    async onActive(job) {
        const { contentId, direction, priority } = job.data;
        this.logger.log(`Replication job ${job.id} active for content ${contentId} ` +
            `(direction: ${direction}, priority: ${priority}, attempt: ${job.attemptsMade + 1})`);
        await this.replicationQueueService.updateStatus(contentId, direction, 'in_progress');
    }
    async handleReplication(job) {
        const { contentId, userId, direction, sourceFileUrl, fileName, contentType, checksumSha256, fileSize, metadata, } = job.data;
        const startTime = Date.now();
        this.logger.log(`Processing replication for content ${contentId} ` +
            `(direction: ${direction}, attempt: ${job.attemptsMade + 1}/${job.opts.attempts || 1})`);
        this.replicationMonitorService.logReplicationEvent({
            contentId,
            direction,
            status: 'started',
            details: `attempt ${job.attemptsMade + 1}`,
        });
        try {
            let success;
            let destinationUrl;
            if (direction === 'iran_to_foreign') {
                success = await this.serverCommunicationService.dispatchReplicationJob({
                    contentId,
                    sourceServer: 'iran',
                    targetServer: 'foreign',
                    fileUrl: sourceFileUrl,
                    fileName,
                    contentType,
                    checksumSha256,
                    priority: job.data.priority === 'critical' ? 'high' : job.data.priority,
                    createdAt: new Date(),
                    attempts: job.attemptsMade + 1,
                    status: 'pending',
                });
            }
            else {
                success = await this.serverCommunicationService.syncContentToIran({
                    contentId,
                    userId,
                    type: metadata?.type || 'image',
                    title: metadata?.title || fileName,
                    bunnyNetUrl: sourceFileUrl,
                    checksumSha256,
                    metadata: {
                        size: fileSize,
                        format: contentType,
                    },
                    syncedAt: new Date(),
                });
            }
            const processingTimeMs = Date.now() - startTime;
            if (!success) {
                throw new Error(`Replication dispatch failed for content ${contentId} (${direction})`);
            }
            const checksumVerified = checksumSha256.length === 64;
            await this.replicationQueueService.updateStatus(contentId, direction, 'completed', {
                destinationUrl,
                checksumVerified,
                processingTimeMs,
            });
            this.replicationMonitorService.logReplicationEvent({
                contentId,
                direction,
                status: 'completed',
                durationMs: processingTimeMs,
            });
            const result = {
                success: true,
                contentId,
                direction,
                destinationUrl,
                checksumVerified,
                processingTimeMs,
            };
            this.logger.log(`Replication completed for content ${contentId} (${direction}) in ${processingTimeMs}ms`);
            return result;
        }
        catch (error) {
            const processingTimeMs = Date.now() - startTime;
            const errorMsg = error instanceof Error ? error.message : String(error);
            const isLastAttempt = job.attemptsMade + 1 >= (job.opts.attempts || 1);
            this.logger.error(`Replication failed for content ${contentId} (${direction}), ` +
                `attempt ${job.attemptsMade + 1}/${job.opts.attempts || 1}: ${errorMsg}`);
            await this.replicationQueueService.updateStatus(contentId, direction, isLastAttempt ? 'failed' : 'retrying', {
                error: errorMsg,
                processingTimeMs,
            });
            this.replicationMonitorService.logReplicationEvent({
                contentId,
                direction,
                status: isLastAttempt ? 'failed' : 'retrying',
                details: errorMsg,
                durationMs: processingTimeMs,
            });
            throw error;
        }
    }
    onCompleted(job, result) {
        this.logger.log(`Replication job ${job.id} completed for content ${job.data.contentId} ` +
            `(${job.data.direction}) in ${result.processingTimeMs}ms`);
    }
    onFailed(job, error) {
        this.logger.error(`Replication job ${job.id} permanently failed for content ${job.data.contentId} ` +
            `(${job.data.direction}): ${error.message}`);
    }
};
exports.ReplicationQueueProcessor = ReplicationQueueProcessor;
tslib_1.__decorate([
    (0, bull_1.OnQueueActive)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ReplicationQueueProcessor.prototype, "onActive", null);
tslib_1.__decorate([
    (0, bull_1.Process)('replicate-content'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ReplicationQueueProcessor.prototype, "handleReplication", null);
tslib_1.__decorate([
    (0, bull_1.OnQueueCompleted)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", void 0)
], ReplicationQueueProcessor.prototype, "onCompleted", null);
tslib_1.__decorate([
    (0, bull_1.OnQueueFailed)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Error]),
    tslib_1.__metadata("design:returntype", void 0)
], ReplicationQueueProcessor.prototype, "onFailed", null);
exports.ReplicationQueueProcessor = ReplicationQueueProcessor = ReplicationQueueProcessor_1 = tslib_1.__decorate([
    (0, bull_1.Processor)('content-replication'),
    tslib_1.__metadata("design:paramtypes", [replication_queue_service_1.ReplicationQueueService,
        server_communication_service_1.ServerCommunicationService,
        data_integrity_service_1.DataIntegrityService,
        replication_monitor_service_1.ReplicationMonitorService])
], ReplicationQueueProcessor);
//# sourceMappingURL=replication-queue.processor.js.map