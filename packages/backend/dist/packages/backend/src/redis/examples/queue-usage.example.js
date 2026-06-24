"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContentReplicationProcessor = exports.ContentReplicationService = exports.VideoCompressionProcessor = exports.VideoCompressionService = exports.UploadProcessingProcessor = exports.UploadProcessingService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const bull_1 = require("@nestjs/bull");
const bull_2 = require("@nestjs/bull");
const redis_module_1 = require("../redis.module");
let UploadProcessingService = class UploadProcessingService {
    uploadQueue;
    constructor(uploadQueue) {
        this.uploadQueue = uploadQueue;
    }
    async queueUploadProcessing(data) {
        const job = await this.uploadQueue.add(data, {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 2000,
            },
            removeOnComplete: 100,
            removeOnFail: false,
        });
        return job.id.toString();
    }
    async getJobStatus(jobId) {
        const job = await this.uploadQueue.getJob(jobId);
        if (!job) {
            return null;
        }
        const state = await job.getState();
        const progress = job.progress();
        const result = job.returnvalue;
        return {
            id: job.id,
            state,
            progress,
            result,
            attemptsMade: job.attemptsMade,
            failedReason: job.failedReason,
        };
    }
};
exports.UploadProcessingService = UploadProcessingService;
exports.UploadProcessingService = UploadProcessingService = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, bull_1.InjectQueue)(redis_module_1.QUEUE_NAMES.UPLOAD_PROCESSING)),
    tslib_1.__metadata("design:paramtypes", [Object])
], UploadProcessingService);
let UploadProcessingProcessor = class UploadProcessingProcessor {
    async handleUploadProcessing(job) {
        const { uploadSessionId, userId, fileUrl, contentType } = job.data;
        try {
            await job.progress(10);
            await job.progress(30);
            await job.progress(50);
            await job.progress(70);
            await job.progress(90);
            await job.progress(100);
            return {
                contentId: 'content-123',
                status: 'success',
                processedUrl: 'https://cdn.pasaj.ir/...',
                thumbnailUrl: 'https://cdn.pasaj.ir/.../thumb.jpg',
            };
        }
        catch (error) {
            return {
                contentId: '',
                status: 'failed',
                error: error.message,
            };
        }
    }
};
exports.UploadProcessingProcessor = UploadProcessingProcessor;
tslib_1.__decorate([
    (0, bull_2.Process)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], UploadProcessingProcessor.prototype, "handleUploadProcessing", null);
exports.UploadProcessingProcessor = UploadProcessingProcessor = tslib_1.__decorate([
    (0, bull_2.Processor)(redis_module_1.QUEUE_NAMES.UPLOAD_PROCESSING)
], UploadProcessingProcessor);
let VideoCompressionService = class VideoCompressionService {
    videoQueue;
    constructor(videoQueue) {
        this.videoQueue = videoQueue;
    }
    async queueVideoCompression(contentId, userId, videoUrl, quality = 'medium') {
        const job = await this.videoQueue.add({
            contentId,
            userId,
            videoUrl,
            quality,
            targetResolutions: ['480p', '720p', '1080p'],
            generateThumbnail: true,
        }, {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 5000,
            },
            timeout: 600000,
        });
        return job.id.toString();
    }
    async queueBatchCompression(videos) {
        const jobs = await this.videoQueue.addBulk(videos.map((video) => ({
            data: {
                ...video,
                quality: 'medium',
                targetResolutions: ['480p', '720p', '1080p'],
                generateThumbnail: true,
            },
            opts: {
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 5000,
                },
            },
        })));
        return jobs.map((job) => job.id.toString());
    }
};
exports.VideoCompressionService = VideoCompressionService;
exports.VideoCompressionService = VideoCompressionService = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, bull_1.InjectQueue)(redis_module_1.QUEUE_NAMES.VIDEO_COMPRESSION)),
    tslib_1.__metadata("design:paramtypes", [Object])
], VideoCompressionService);
let VideoCompressionProcessor = class VideoCompressionProcessor {
    async handleVideoCompression(job) {
        const { contentId, videoUrl, quality, targetResolutions, generateThumbnail } = job.data;
        try {
            const variants = [];
            for (let i = 0; i < targetResolutions.length; i++) {
                const resolution = targetResolutions[i];
                const progress = 20 + (i / targetResolutions.length) * 60;
                await job.progress(progress);
                variants.push({
                    quality: resolution,
                    url: `https://cdn.pasaj.ir/.../${resolution}.mp4`,
                    size: 1024000,
                    resolution: resolution === '480p' ? '854x480' : '1280x720',
                });
            }
            await job.progress(85);
            let thumbnailUrl;
            if (generateThumbnail) {
                thumbnailUrl = 'https://cdn.pasaj.ir/.../thumb.jpg';
            }
            await job.progress(100);
            return {
                contentId,
                status: 'success',
                variants,
                thumbnailUrl,
            };
        }
        catch (error) {
            return {
                contentId,
                status: 'failed',
                error: error.message,
            };
        }
    }
};
exports.VideoCompressionProcessor = VideoCompressionProcessor;
tslib_1.__decorate([
    (0, bull_2.Process)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], VideoCompressionProcessor.prototype, "handleVideoCompression", null);
exports.VideoCompressionProcessor = VideoCompressionProcessor = tslib_1.__decorate([
    (0, bull_2.Processor)(redis_module_1.QUEUE_NAMES.VIDEO_COMPRESSION)
], VideoCompressionProcessor);
let ContentReplicationService = class ContentReplicationService {
    replicationQueue;
    constructor(replicationQueue) {
        this.replicationQueue = replicationQueue;
    }
    async queueReplication(contentId, userId, sourceUrl, sourceServer, priority = 'normal') {
        const targetServer = sourceServer === 'iran' ? 'foreign' : 'iran';
        const job = await this.replicationQueue.add({
            contentId,
            userId,
            sourceUrl,
            sourceServer,
            targetServer,
            priority,
        }, {
            priority: priority === 'high' ? 1 : priority === 'normal' ? 5 : 10,
            attempts: 5,
            backoff: {
                type: 'exponential',
                delay: 10000,
            },
            timeout: 1800000,
        });
        return job.id.toString();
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
            total: waiting + active + completed + failed + delayed,
        };
    }
};
exports.ContentReplicationService = ContentReplicationService;
exports.ContentReplicationService = ContentReplicationService = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, bull_1.InjectQueue)(redis_module_1.QUEUE_NAMES.CONTENT_REPLICATION)),
    tslib_1.__metadata("design:paramtypes", [Object])
], ContentReplicationService);
let ContentReplicationProcessor = class ContentReplicationProcessor {
    async handleContentReplication(job) {
        const { contentId, sourceUrl, sourceServer, targetServer } = job.data;
        try {
            await job.progress(30);
            await job.progress(50);
            await job.progress(80);
            await job.progress(95);
            await job.progress(100);
            return {
                contentId,
                status: 'success',
                replicatedUrl: 'https://cdn.target.com/...',
                checksum: 'abc123...',
            };
        }
        catch (error) {
            return {
                contentId,
                status: 'failed',
                error: error.message,
            };
        }
    }
};
exports.ContentReplicationProcessor = ContentReplicationProcessor;
tslib_1.__decorate([
    (0, bull_2.Process)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ContentReplicationProcessor.prototype, "handleContentReplication", null);
exports.ContentReplicationProcessor = ContentReplicationProcessor = tslib_1.__decorate([
    (0, bull_2.Processor)(redis_module_1.QUEUE_NAMES.CONTENT_REPLICATION)
], ContentReplicationProcessor);
//# sourceMappingURL=queue-usage.example.js.map