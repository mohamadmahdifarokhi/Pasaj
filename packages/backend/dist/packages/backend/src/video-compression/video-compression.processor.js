"use strict";
var VideoCompressionProcessor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.VideoCompressionProcessor = void 0;
const tslib_1 = require("tslib");
const bull_1 = require("@nestjs/bull");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const fs = tslib_1.__importStar(require("fs/promises"));
const path = tslib_1.__importStar(require("path"));
const video_compression_service_1 = require("./video-compression.service");
const content_schema_1 = require("../schemas/content.schema");
const processing_job_schema_1 = require("../schemas/processing-job.schema");
const cdn_service_1 = require("../cdn/cdn.service");
const metadata_extraction_service_1 = require("../metadata/metadata-extraction.service");
const notification_service_1 = require("../notifications/notification.service");
const watermark_service_1 = require("../watermark/watermark.service");
const content_indexing_service_1 = require("../search/content-indexing.service");
let VideoCompressionProcessor = VideoCompressionProcessor_1 = class VideoCompressionProcessor {
    compressionService;
    contentModel;
    processingJobModel;
    cdnService;
    metadataService;
    notificationService;
    watermarkService;
    contentIndexingService;
    logger = new common_1.Logger(VideoCompressionProcessor_1.name);
    constructor(compressionService, contentModel, processingJobModel, cdnService, metadataService, notificationService, watermarkService, contentIndexingService) {
        this.compressionService = compressionService;
        this.contentModel = contentModel;
        this.processingJobModel = processingJobModel;
        this.cdnService = cdnService;
        this.metadataService = metadataService;
        this.notificationService = notificationService;
        this.watermarkService = watermarkService;
        this.contentIndexingService = contentIndexingService;
    }
    async onActive(job) {
        const { contentId, userId } = job.data;
        this.logger.log(`Job ${job.id} is now active for content ${contentId}`);
        await this.processingJobModel.findOneAndUpdate({ jobId: job.id.toString() }, {
            $set: {
                status: 'processing',
                startedAt: new Date(),
            },
            $inc: { attempts: 1 },
        }, { upsert: true, new: true });
        await this.contentModel.findByIdAndUpdate(contentId, {
            status: 'processing',
        });
    }
    async handleCompression(job) {
        const { contentId, inputUrl, quality, userId } = job.data;
        const startTime = Date.now();
        this.logger.log(`Processing compression job ${job.id} for content ${contentId} (attempt ${job.attemptsMade + 1}/${job.opts.attempts || 1})`);
        try {
            const processingJob = await this.processingJobModel.findOneAndUpdate({ jobId: job.id.toString() }, {
                $setOnInsert: {
                    userId,
                    contentId,
                    jobId: job.id.toString(),
                    jobType: 'video-compression',
                    jobData: job.data,
                    maxAttempts: job.opts.attempts || 3,
                },
                $set: {
                    status: 'processing',
                    startedAt: new Date(),
                },
            }, { upsert: true, new: true });
            const queueTime = startTime - job.timestamp;
            const content = await this.contentModel.findById(contentId);
            if (!content) {
                throw new Error(`Content ${contentId} not found`);
            }
            this.logger.log(`Downloading video from: ${inputUrl}`);
            const tempInputPath = await this.downloadVideo(inputUrl);
            this.logger.log('Extracting metadata from original video');
            const originalMetadata = await this.metadataService.extractVideoMetadata(tempInputPath);
            this.logger.log(`Original metadata: ${originalMetadata.resolution.width}x${originalMetadata.resolution.height}, ` +
                `${originalMetadata.duration.toFixed(2)}s, ${originalMetadata.codec}`);
            const originalStats = await fs.stat(tempInputPath);
            const originalSize = originalStats.size;
            this.logger.log(`Original video size: ${originalSize} bytes`);
            const result = await this.compressionService.generateMultiResolutionVariants(tempInputPath, quality);
            if (!result.success || !result.variants || !result.thumbnailPath) {
                throw new Error(result.error || 'Compression failed without error message');
            }
            this.logger.log(`Generated ${result.variants.length} video variants`);
            const shouldWatermark = await this.watermarkService.shouldApplyWatermark(userId.toString());
            if (shouldWatermark) {
                this.logger.log(`Applying watermark to video variants for Free tier user ${userId}`);
                try {
                    for (const variant of result.variants) {
                        const watermarkedPath = variant.outputPath.replace('.mp4', '_watermarked.mp4');
                        await this.watermarkService.applyWatermarkToVideo(variant.outputPath, watermarkedPath, { position: 'bottom-right', padding: 20, opacity: 0.7 });
                        await fs.unlink(variant.outputPath);
                        await fs.rename(watermarkedPath, variant.outputPath);
                        this.logger.log(`Applied watermark to ${variant.resolution} variant`);
                    }
                }
                catch (watermarkError) {
                    this.logger.error(`Failed to apply watermark: ${watermarkError.message}. Continuing with unwatermarked videos.`, watermarkError.stack);
                }
            }
            else {
                this.logger.log(`User ${userId} is on paid tier, skipping watermark`);
            }
            const processedVariants = [];
            let totalCompressedSize = 0;
            for (const variant of result.variants) {
                this.logger.log(`Uploading ${variant.resolution} variant to CDN`);
                const variantBuffer = await fs.readFile(variant.outputPath);
                const uploadResult = await this.cdnService.uploadFile(variantBuffer, {
                    fileName: `videos/${userId}/${contentId}/${variant.resolution}.mp4`,
                    contentType: 'video/mp4',
                    isPublic: true,
                });
                processedVariants.push({
                    url: uploadResult.url,
                    cdnUrl: uploadResult.cdnUrl,
                    size: variant.size,
                    quality,
                    resolution: `${variant.width}x${variant.height}`,
                });
                totalCompressedSize += variant.size;
                this.logger.log(`Uploaded ${variant.resolution} variant: ${uploadResult.url} (${variant.size} bytes)`);
            }
            const avgCompressedSize = totalCompressedSize / result.variants.length;
            const reductionPercent = ((originalSize - avgCompressedSize) / originalSize) * 100;
            this.logger.log(`Average compressed size: ${avgCompressedSize.toFixed(0)} bytes (${reductionPercent.toFixed(1)}% reduction)`);
            if (reductionPercent < 50) {
                this.logger.warn(`Compression achieved only ${reductionPercent.toFixed(1)}% reduction (target: 50%)`);
            }
            this.logger.log('Uploading thumbnail to CDN');
            const thumbnailBuffer = await fs.readFile(result.thumbnailPath);
            const thumbnailUploadResult = await this.cdnService.uploadFile(thumbnailBuffer, {
                fileName: `videos/${userId}/${contentId}/thumbnail.jpg`,
                contentType: 'image/jpeg',
                isPublic: true,
            });
            content.media.processed = processedVariants;
            content.media.thumbnail = thumbnailUploadResult.url;
            content.metadata = {
                duration: originalMetadata.duration,
                resolution: originalMetadata.resolution,
                size: originalSize,
                format: originalMetadata.format,
                codec: originalMetadata.codec,
            };
            content.status = 'ready';
            await content.save();
            try {
                await this.contentIndexingService.scheduleIndex({
                    id: content._id.toString(),
                    userId: content.userId.toString(),
                    title: content.title,
                    description: content.description,
                    type: content.type,
                    tags: content.tags ?? [],
                    category: content.category,
                    createdAt: content.createdAt ?? new Date(),
                    viewCount: content.analytics?.views ?? 0,
                });
                this.logger.debug(`Content re-indexed after processing: ${contentId}`);
            }
            catch (indexError) {
                this.logger.error(`Failed to re-index content ${contentId} after processing: ${indexError.message}`);
            }
            await fs.unlink(tempInputPath);
            const tempDir = path.dirname(result.variants[0].outputPath);
            await this.compressionService.cleanupTempFiles(tempDir);
            const processingTime = Date.now() - startTime;
            const totalTime = Date.now() - job.timestamp;
            await this.processingJobModel.findOneAndUpdate({ jobId: job.id.toString() }, {
                $set: {
                    status: 'completed',
                    completedAt: new Date(),
                    result: {
                        variantsGenerated: result.variants.length,
                        totalCompressedSize,
                        originalSize,
                        reductionPercent,
                        thumbnailUrl: thumbnailUploadResult.url,
                    },
                    processingMetrics: {
                        queueTime,
                        processingTime,
                        totalTime,
                        originalSize,
                        compressedSize: totalCompressedSize,
                        compressionRatio: reductionPercent,
                    },
                },
            });
            await this.notificationService.notifyVideoProcessingComplete(userId.toString(), contentId.toString(), content.title, processingTime);
            this.logger.log(`Compression job ${job.id} completed successfully for content ${contentId}`);
            return {
                success: true,
                contentId,
                variantsGenerated: result.variants.length,
                totalCompressedSize,
                originalSize,
                reductionPercent,
                thumbnailUrl: thumbnailUploadResult.url,
                variants: processedVariants,
                processingTime,
                queueTime,
                totalTime,
            };
        }
        catch (error) {
            this.logger.error(`Compression job ${job.id} failed for content ${contentId} (attempt ${job.attemptsMade + 1}/${job.opts.attempts || 1}): ${error.message}`, error.stack);
            try {
                const content = await this.contentModel.findById(contentId);
                if (content) {
                    const isLastAttempt = (job.attemptsMade + 1) >= (job.opts.attempts || 1);
                    if (isLastAttempt) {
                        content.status = 'failed';
                        content.errorMessage = error.message;
                        content.errorHistory.push(`${new Date().toISOString()}: Attempt ${job.attemptsMade + 1} - ${error.message}`);
                        await content.save();
                        this.logger.log(`Content ${contentId} marked as failed after ${job.attemptsMade + 1} attempts, ` +
                            `original file retained at ${content.media.original.url}`);
                        await this.processingJobModel.findOneAndUpdate({ jobId: job.id.toString() }, {
                            $set: {
                                status: 'failed',
                                failedAt: new Date(),
                                error: error.message,
                            },
                            $push: {
                                errorHistory: `Attempt ${job.attemptsMade + 1}: ${error.message}`,
                            },
                        });
                        await this.notificationService.notifyVideoProcessingFailed(userId.toString(), contentId.toString(), content.title, error.message);
                    }
                    else {
                        const nextRetryDelay = Math.pow(2, job.attemptsMade) * 2000;
                        const nextRetryAt = new Date(Date.now() + nextRetryDelay);
                        content.errorHistory.push(`${new Date().toISOString()}: Attempt ${job.attemptsMade + 1} - ${error.message} (will retry)`);
                        await content.save();
                        await this.processingJobModel.findOneAndUpdate({ jobId: job.id.toString() }, {
                            $set: {
                                status: 'retrying',
                                nextRetryAt,
                            },
                            $push: {
                                errorHistory: `Attempt ${job.attemptsMade + 1}: ${error.message}`,
                            },
                        });
                        this.logger.log(`Content ${contentId} will be retried (attempt ${job.attemptsMade + 2}/${job.opts.attempts || 1}) in ${nextRetryDelay}ms`);
                    }
                }
            }
            catch (updateError) {
                this.logger.error(`Failed to update content status: ${updateError.message}`);
            }
            throw error;
        }
    }
    async downloadVideo(url) {
        if (url.startsWith('/') || url.startsWith('file://')) {
            return url.replace('file://', '');
        }
        throw new Error('Remote video download not yet implemented. Use local file paths for testing.');
    }
    onCompleted(job, result) {
        this.logger.log(`Compression job ${job.id} completed for content ${job.data.contentId}`);
        this.logger.debug(`Result: ${JSON.stringify(result)}`);
    }
    onFailed(job, error) {
        this.logger.error(`Compression job ${job.id} failed for content ${job.data.contentId}: ${error.message}`);
    }
};
exports.VideoCompressionProcessor = VideoCompressionProcessor;
tslib_1.__decorate([
    (0, bull_1.OnQueueActive)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], VideoCompressionProcessor.prototype, "onActive", null);
tslib_1.__decorate([
    (0, bull_1.Process)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], VideoCompressionProcessor.prototype, "handleCompression", null);
tslib_1.__decorate([
    (0, bull_1.OnQueueCompleted)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", void 0)
], VideoCompressionProcessor.prototype, "onCompleted", null);
tslib_1.__decorate([
    (0, bull_1.OnQueueFailed)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Error]),
    tslib_1.__metadata("design:returntype", void 0)
], VideoCompressionProcessor.prototype, "onFailed", null);
exports.VideoCompressionProcessor = VideoCompressionProcessor = VideoCompressionProcessor_1 = tslib_1.__decorate([
    (0, bull_1.Processor)('video-compression'),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__param(2, (0, mongoose_1.InjectModel)(processing_job_schema_1.ProcessingJob.name)),
    tslib_1.__metadata("design:paramtypes", [video_compression_service_1.VideoCompressionService,
        mongoose_2.Model,
        mongoose_2.Model,
        cdn_service_1.CDNService,
        metadata_extraction_service_1.MetadataExtractionService,
        notification_service_1.NotificationService,
        watermark_service_1.WatermarkService,
        content_indexing_service_1.ContentIndexingService])
], VideoCompressionProcessor);
//# sourceMappingURL=video-compression.processor.js.map