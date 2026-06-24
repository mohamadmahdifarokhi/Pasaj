"use strict";
var BidirectionalSyncService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BidirectionalSyncService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const replication_queue_service_1 = require("./replication-queue.service");
let BidirectionalSyncService = BidirectionalSyncService_1 = class BidirectionalSyncService {
    replicationQueueService;
    logger = new common_1.Logger(BidirectionalSyncService_1.name);
    constructor(replicationQueueService) {
        this.replicationQueueService = replicationQueueService;
    }
    async syncFromIranToForeign(params) {
        this.logger.log(`Triggering iran→foreign replication for content ${params.contentId}`);
        const options = {
            contentId: params.contentId,
            userId: params.userId,
            direction: 'iran_to_foreign',
            sourceFileUrl: params.fileUrl,
            fileName: params.fileName,
            contentType: params.contentType,
            checksumSha256: params.checksumSha256,
            fileSize: params.fileSize,
            isNewContent: true,
            contentCreatedAt: params.contentCreatedAt || new Date(),
            metadata: params.metadata,
        };
        const jobId = await this.replicationQueueService.addToQueue(options);
        this.logger.log(`Iran→foreign replication job ${jobId} queued for content ${params.contentId}`);
        return jobId;
    }
    async syncFromForeignToIran(params) {
        this.logger.log(`Triggering foreign→iran replication for content ${params.contentId}`);
        const options = {
            contentId: params.contentId,
            userId: params.userId,
            direction: 'foreign_to_iran',
            sourceFileUrl: params.fileUrl,
            fileName: params.fileName,
            contentType: params.contentType,
            checksumSha256: params.checksumSha256,
            fileSize: params.fileSize,
            isNewContent: !params.isHistorical,
            contentCreatedAt: params.contentCreatedAt || new Date(),
            metadata: params.metadata,
        };
        const jobId = await this.replicationQueueService.addToQueue(options);
        this.logger.log(`Foreign→iran replication job ${jobId} queued for content ${params.contentId}`);
        return jobId;
    }
    async syncBidirectional(params) {
        const [iranToForeignJobId, foreignToIranJobId] = await Promise.all([
            this.syncFromIranToForeign({
                contentId: params.contentId,
                userId: params.userId,
                fileUrl: params.iranFileUrl,
                fileName: params.fileName,
                contentType: params.contentType,
                checksumSha256: params.checksumSha256,
                fileSize: params.fileSize,
                contentCreatedAt: params.contentCreatedAt,
                metadata: params.metadata,
            }),
            this.syncFromForeignToIran({
                contentId: params.contentId,
                userId: params.userId,
                fileUrl: params.foreignFileUrl,
                fileName: params.fileName,
                contentType: params.contentType,
                checksumSha256: params.checksumSha256,
                fileSize: params.fileSize,
                contentCreatedAt: params.contentCreatedAt,
                metadata: params.metadata,
            }),
        ]);
        return { iranToForeignJobId, foreignToIranJobId };
    }
    async getReplicationStatus(contentId) {
        return this.replicationQueueService.getContentReplicationStatus(contentId);
    }
    async retryReplication(contentId, direction) {
        this.logger.log(`Manually retrying ${direction} replication for content ${contentId}`);
        return this.replicationQueueService.retryFailed(contentId, direction);
    }
};
exports.BidirectionalSyncService = BidirectionalSyncService;
exports.BidirectionalSyncService = BidirectionalSyncService = BidirectionalSyncService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [replication_queue_service_1.ReplicationQueueService])
], BidirectionalSyncService);
//# sourceMappingURL=bidirectional-sync.service.js.map