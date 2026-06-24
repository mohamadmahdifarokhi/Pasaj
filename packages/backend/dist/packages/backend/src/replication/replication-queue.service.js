"use strict";
var ReplicationQueueService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReplicationQueueService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const bull_1 = require("@nestjs/bull");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const replication_record_schema_1 = require("./schemas/replication-record.schema");
let ReplicationQueueService = class ReplicationQueueService {
    static { ReplicationQueueService_1 = this; }
    replicationQueue;
    replicationRecordModel;
    logger = new common_1.Logger(ReplicationQueueService_1.name);
    static PRIORITY_MAP = {
        critical: 1,
        high: 2,
        normal: 3,
        low: 4,
    };
    static MAX_ATTEMPTS = 5;
    static BASE_BACKOFF_DELAY_MS = 60_000;
    static NEW_CONTENT_THRESHOLD_MS = 60 * 60 * 1000;
    constructor(replicationQueue, replicationRecordModel) {
        this.replicationQueue = replicationQueue;
        this.replicationRecordModel = replicationRecordModel;
    }
    async addToQueue(options) {
        const { contentId, userId, direction, sourceFileUrl, fileName, contentType, checksumSha256, fileSize, isNewContent, contentCreatedAt, metadata, } = options;
        const isNew = isNewContent ?? this.isContentNew(contentCreatedAt);
        const priority = this.determinePriority(isNew, fileSize);
        this.logger.log(`Adding content ${contentId} to replication queue (direction: ${direction}, priority: ${priority}, isNew: ${isNew})`);
        const record = await this.replicationRecordModel.findOneAndUpdate({ contentId: new mongoose_2.Types.ObjectId(contentId), direction }, {
            $set: {
                userId: new mongoose_2.Types.ObjectId(userId),
                status: 'queued',
                priority,
                sourceFileUrl,
                fileName,
                contentType,
                checksumSha256,
                fileSize,
                isNewContent: isNew,
                contentCreatedAt: contentCreatedAt || new Date(),
                metadata,
                maxAttempts: ReplicationQueueService_1.MAX_ATTEMPTS,
            },
            $setOnInsert: {
                attempts: 0,
                errorHistory: [],
            },
        }, { upsert: true, new: true });
        const jobData = {
            contentId,
            userId,
            direction,
            sourceFileUrl,
            fileName,
            contentType,
            checksumSha256,
            fileSize,
            priority,
            isNewContent: isNew,
            contentCreatedAt: contentCreatedAt || new Date(),
            attemptCount: record.attempts,
            maxAttempts: ReplicationQueueService_1.MAX_ATTEMPTS,
            metadata,
        };
        const jobOptions = {
            priority: ReplicationQueueService_1.PRIORITY_MAP[priority],
            attempts: ReplicationQueueService_1.MAX_ATTEMPTS,
            backoff: {
                type: 'exponential',
                delay: ReplicationQueueService_1.BASE_BACKOFF_DELAY_MS,
            },
            removeOnComplete: 100,
            removeOnFail: 500,
            jobId: `replication-${contentId}-${direction}`,
        };
        const job = await this.replicationQueue.add('replicate-content', jobData, jobOptions);
        await this.replicationRecordModel.updateOne({ _id: record._id }, { $set: { bullJobId: job.id?.toString() } });
        this.logger.log(`Content ${contentId} queued for replication (jobId: ${job.id}, priority: ${priority})`);
        return job.id?.toString() || record._id.toString();
    }
    async updateStatus(contentId, direction, status, details) {
        const updateFields = {
            status,
            lastAttemptAt: new Date(),
        };
        if (status === 'completed') {
            updateFields.completedAt = new Date();
            if (details?.destinationUrl) {
                updateFields.destinationUrl = details.destinationUrl;
            }
            if (details?.checksumVerified !== undefined) {
                updateFields.checksumVerified = details.checksumVerified;
            }
            if (details?.processingTimeMs !== undefined) {
                updateFields.processingTimeMs = details.processingTimeMs;
            }
        }
        if (status === 'failed' || status === 'retrying') {
            if (details?.error) {
                updateFields.error = details.error;
            }
        }
        const update = {
            $set: updateFields,
            $inc: { attempts: status === 'in_progress' ? 1 : 0 },
        };
        if (details?.error) {
            update.$push = {
                errorHistory: `${new Date().toISOString()}: ${details.error}`,
            };
        }
        await this.replicationRecordModel.updateOne({ contentId: new mongoose_2.Types.ObjectId(contentId), direction }, update);
        this.logger.debug(`Updated replication status for content ${contentId} (${direction}): ${status}`);
    }
    async getContentReplicationStatus(contentId) {
        const records = await this.replicationRecordModel
            .find({ contentId: new mongoose_2.Types.ObjectId(contentId) })
            .exec();
        const iranToForeign = records.find((r) => r.direction === 'iran_to_foreign');
        const foreignToIran = records.find((r) => r.direction === 'foreign_to_iran');
        return {
            contentId,
            iranToForeign: {
                status: iranToForeign?.status || 'pending',
                lastAttemptAt: iranToForeign?.lastAttemptAt,
                completedAt: iranToForeign?.completedAt,
                error: iranToForeign?.error,
                attempts: iranToForeign?.attempts || 0,
            },
            foreignToIran: {
                status: foreignToIran?.status || 'pending',
                lastAttemptAt: foreignToIran?.lastAttemptAt,
                completedAt: foreignToIran?.completedAt,
                error: foreignToIran?.error,
                attempts: foreignToIran?.attempts || 0,
            },
        };
    }
    async getPendingReplications(limit = 50) {
        return this.replicationRecordModel
            .find({
            status: { $in: ['pending', 'retrying'] },
            $or: [
                { nextRetryAt: { $exists: false } },
                { nextRetryAt: { $lte: new Date() } },
            ],
        })
            .sort({ isNewContent: -1, priority: 1, createdAt: 1 })
            .limit(limit)
            .exec();
    }
    async getQueueStats() {
        const [waiting, active, completed, failed, delayed] = await Promise.all([
            this.replicationQueue.getWaitingCount(),
            this.replicationQueue.getActiveCount(),
            this.replicationQueue.getCompletedCount(),
            this.replicationQueue.getFailedCount(),
            this.replicationQueue.getDelayedCount(),
        ]);
        return {
            waiting,
            active,
            completed,
            failed,
            delayed,
            totalProcessed: completed + failed,
        };
    }
    async getQueueLength() {
        const [waiting, delayed] = await Promise.all([
            this.replicationQueue.getWaitingCount(),
            this.replicationQueue.getDelayedCount(),
        ]);
        return waiting + delayed;
    }
    async retryFailed(contentId, direction) {
        const record = await this.replicationRecordModel.findOne({
            contentId: new mongoose_2.Types.ObjectId(contentId),
            direction,
            status: 'failed',
        });
        if (!record) {
            this.logger.warn(`No failed replication record found for content ${contentId} (${direction})`);
            return false;
        }
        if (record.attempts >= record.maxAttempts) {
            this.logger.warn(`Content ${contentId} has exceeded max retry attempts (${record.attempts}/${record.maxAttempts})`);
            return false;
        }
        await this.addToQueue({
            contentId: record.contentId.toString(),
            userId: record.userId.toString(),
            direction: record.direction,
            sourceFileUrl: record.sourceFileUrl,
            fileName: record.fileName,
            contentType: record.contentType,
            checksumSha256: record.checksumSha256,
            fileSize: record.fileSize,
            isNewContent: record.isNewContent,
            contentCreatedAt: record.contentCreatedAt,
            metadata: record.metadata,
        });
        return true;
    }
    async getUserReplicationRecords(userId, options) {
        const query = { userId: new mongoose_2.Types.ObjectId(userId) };
        if (options?.status) {
            query.status = options.status;
        }
        const [records, total] = await Promise.all([
            this.replicationRecordModel
                .find(query)
                .sort({ createdAt: -1 })
                .skip(options?.offset || 0)
                .limit(options?.limit || 20)
                .exec(),
            this.replicationRecordModel.countDocuments(query).exec(),
        ]);
        return { records, total };
    }
    isContentNew(contentCreatedAt) {
        if (!contentCreatedAt) {
            return true;
        }
        const ageMs = Date.now() - contentCreatedAt.getTime();
        return ageMs < ReplicationQueueService_1.NEW_CONTENT_THRESHOLD_MS;
    }
    determinePriority(isNew, fileSize) {
        const isLargeFile = fileSize > 50 * 1024 * 1024;
        if (isNew) {
            return isLargeFile ? 'high' : 'critical';
        }
        return isLargeFile ? 'low' : 'normal';
    }
};
exports.ReplicationQueueService = ReplicationQueueService;
exports.ReplicationQueueService = ReplicationQueueService = ReplicationQueueService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, bull_1.InjectQueue)('content-replication')),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(replication_record_schema_1.ReplicationRecord.name)),
    tslib_1.__metadata("design:paramtypes", [Object, mongoose_2.Model])
], ReplicationQueueService);
//# sourceMappingURL=replication-queue.service.js.map