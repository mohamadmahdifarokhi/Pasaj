import { Processor, Process, OnQueueCompleted, OnQueueFailed, OnQueueActive } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Job } from 'bull';
import * as fs from 'fs/promises';
import * as path from 'path';
import { VideoCompressionService, VideoCompressionJob } from './video-compression.service';
import { Content, ContentDocument } from '../schemas/content.schema';
import { ProcessingJob, ProcessingJobDocument } from '../schemas/processing-job.schema';
import { CDNService } from '../cdn/cdn.service';
import { MetadataExtractionService } from '../metadata/metadata-extraction.service';
import { NotificationService } from '../notifications/notification.service';
import { WatermarkService } from '../watermark/watermark.service';
import { ContentIndexingService } from '../search/content-indexing.service';

/**
 * Video Compression Processor
 *
 * Processes video compression jobs from the BullMQ queue
 *
 * Requirements:
 * - 12.8: Process videos in background queue without blocking uploads
 * - 12.8: Track processing status in database
 * - 12.8: Send completion notifications
 * - 12.5: Replace original file with compressed version when compression completes
 * - 12.7: Retain original file and log error if compression fails
 * - 4.9: Retry up to 3 times with exponential backoff
 */
@Processor('video-compression')
export class VideoCompressionProcessor {
  private readonly logger = new Logger(VideoCompressionProcessor.name);

  constructor(
    private readonly compressionService: VideoCompressionService,
    @InjectModel(Content.name)
    private readonly contentModel: Model<ContentDocument>,
    @InjectModel(ProcessingJob.name)
    private readonly processingJobModel: Model<ProcessingJobDocument>,
    private readonly cdnService: CDNService,
    private readonly metadataService: MetadataExtractionService,
    private readonly notificationService: NotificationService,
    private readonly watermarkService: WatermarkService,
    private readonly contentIndexingService: ContentIndexingService,
  ) {}

  /**
   * Handle job becoming active
   * Requirement 12.8: Track processing status in database
   */
  @OnQueueActive()
  async onActive(job: Job<VideoCompressionJob>) {
    const { contentId, userId } = job.data;

    this.logger.log(`Job ${job.id} is now active for content ${contentId}`);

    // Update or create processing job record
    await this.processingJobModel.findOneAndUpdate(
      { jobId: job.id.toString() },
      {
        $set: {
          status: 'processing',
          startedAt: new Date(),
        },
        $inc: { attempts: 1 },
      },
      { upsert: true, new: true },
    );

    // Update content status
    await this.contentModel.findByIdAndUpdate(contentId, {
      status: 'processing',
    });
  }

  /**
   * Process video compression job
   *
   * Requirements:
   * - 12.1: Use FFmpeg to compress all uploaded video files
   * - 12.2: Encode videos with H.264 codec and AAC audio
   * - 12.4: Generate 1080p, 720p, and 480p variants
   * - 12.5: Replace original file with compressed version
   * - 12.6: Preserve aspect ratio during compression
   * - 12.8: Track processing status in database
   * - 12.8: Send completion notifications
   * - 12.9: Achieve minimum 50% file size reduction
   * - 12.10: Generate thumbnail image from first frame
   * - 4.9: Retry up to 3 times with exponential backoff
   */
  @Process()
  async handleCompression(job: Job<VideoCompressionJob>) {
    const { contentId, inputUrl, quality, userId } = job.data;
    const startTime = Date.now();

    this.logger.log(`Processing compression job ${job.id} for content ${contentId} (attempt ${job.attemptsMade + 1}/${job.opts.attempts || 1})`);

    try {
      // Create or update processing job record in database
      // Requirement 12.8: Track processing status in database
      const processingJob = await this.processingJobModel.findOneAndUpdate(
        { jobId: job.id.toString() },
        {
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
        },
        { upsert: true, new: true },
      );

      const queueTime = startTime - job.timestamp;
      // Find the content document
      const content = await this.contentModel.findById(contentId);
      if (!content) {
        throw new Error(`Content ${contentId} not found`);
      }

      // Download the video from CDN to local temp file
      this.logger.log(`Downloading video from: ${inputUrl}`);
      const tempInputPath = await this.downloadVideo(inputUrl);

      // Extract metadata from original video using metadata service
      this.logger.log('Extracting metadata from original video');
      const originalMetadata = await this.metadataService.extractVideoMetadata(tempInputPath);
      this.logger.log(
        `Original metadata: ${originalMetadata.resolution.width}x${originalMetadata.resolution.height}, ` +
        `${originalMetadata.duration.toFixed(2)}s, ${originalMetadata.codec}`,
      );

      // Get original file size for comparison
      const originalStats = await fs.stat(tempInputPath);
      const originalSize = originalStats.size;
      this.logger.log(`Original video size: ${originalSize} bytes`);

      // Generate multi-resolution variants (Requirement 12.4)
      const result = await this.compressionService.generateMultiResolutionVariants(
        tempInputPath,
        quality,
      );

      if (!result.success || !result.variants || !result.thumbnailPath) {
        throw new Error(result.error || 'Compression failed without error message');
      }

      this.logger.log(`Generated ${result.variants.length} video variants`);

      // Apply watermark to variants if user is on Free tier
      // Requirements: 3.7, 13.5, 13.6
      const shouldWatermark = await this.watermarkService.shouldApplyWatermark(userId.toString());

      if (shouldWatermark) {
        this.logger.log(`Applying watermark to video variants for Free tier user ${userId}`);

        try {
          // Apply watermark to each variant
          for (const variant of result.variants) {
            const watermarkedPath = variant.outputPath.replace('.mp4', '_watermarked.mp4');

            await this.watermarkService.applyWatermarkToVideo(
              variant.outputPath,
              watermarkedPath,
              { position: 'bottom-right', padding: 20, opacity: 0.7 }
            );

            // Replace original with watermarked version
            await fs.unlink(variant.outputPath);
            await fs.rename(watermarkedPath, variant.outputPath);

            this.logger.log(`Applied watermark to ${variant.resolution} variant`);
          }
        } catch (watermarkError: any) {
          this.logger.error(
            `Failed to apply watermark: ${watermarkError.message}. Continuing with unwatermarked videos.`,
            watermarkError.stack
          );
          // Continue processing even if watermarking fails
        }
      } else {
        this.logger.log(`User ${userId} is on paid tier, skipping watermark`);
      }

      // Upload all variants to CDN and collect metadata
      const processedVariants = [];
      let totalCompressedSize = 0;

      for (const variant of result.variants) {
        this.logger.log(`Uploading ${variant.resolution} variant to CDN`);

        const variantBuffer = await fs.readFile(variant.outputPath);
        const uploadResult = await this.cdnService.uploadFile(
          variantBuffer,
          {
            fileName: `videos/${userId}/${contentId}/${variant.resolution}.mp4`,
            contentType: 'video/mp4',
            isPublic: true,
          },
        );

        processedVariants.push({
          url: uploadResult.url,
          cdnUrl: uploadResult.cdnUrl,
          size: variant.size,
          quality,
          resolution: `${variant.width}x${variant.height}`,
        });

        totalCompressedSize += variant.size;

        this.logger.log(
          `Uploaded ${variant.resolution} variant: ${uploadResult.url} (${variant.size} bytes)`
        );
      }

      // Calculate average compression ratio across all variants
      const avgCompressedSize = totalCompressedSize / result.variants.length;
      const reductionPercent = ((originalSize - avgCompressedSize) / originalSize) * 100;

      this.logger.log(
        `Average compressed size: ${avgCompressedSize.toFixed(0)} bytes (${reductionPercent.toFixed(1)}% reduction)`,
      );

      if (reductionPercent < 50) {
        this.logger.warn(
          `Compression achieved only ${reductionPercent.toFixed(1)}% reduction (target: 50%)`,
        );
      }

      // Upload thumbnail to CDN
      this.logger.log('Uploading thumbnail to CDN');
      const thumbnailBuffer = await fs.readFile(result.thumbnailPath);
      const thumbnailUploadResult = await this.cdnService.uploadFile(
        thumbnailBuffer,
        {
          fileName: `videos/${userId}/${contentId}/thumbnail.jpg`,
          contentType: 'image/jpeg',
          isPublic: true,
        },
      );

      // Update content document with all variants and metadata
      // Requirement 12.5: Replace original file with compressed versions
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

      // Re-index content in Typesense now that it's ready (Requirement 7.1, 7.8)
      // Index is updated within 30 seconds via the content-indexing queue
      try {
        await this.contentIndexingService.scheduleIndex({
          id: content._id.toString(),
          userId: content.userId.toString(),
          title: content.title,
          description: content.description,
          type: content.type,
          tags: content.tags ?? [],
          category: content.category,
          createdAt: (content as any).createdAt ?? new Date(),
          viewCount: content.analytics?.views ?? 0,
        });
        this.logger.debug(`Content re-indexed after processing: ${contentId}`);
      } catch (indexError: any) {
        // Log but do not fail processing if indexing fails
        this.logger.error(
          `Failed to re-index content ${contentId} after processing: ${indexError.message}`,
        );
      }

      // Clean up temporary files
      await fs.unlink(tempInputPath);
      const tempDir = path.dirname(result.variants[0].outputPath);
      await this.compressionService.cleanupTempFiles(tempDir);

      // Calculate processing metrics
      const processingTime = Date.now() - startTime;
      const totalTime = Date.now() - job.timestamp;

      // Update processing job with success status and metrics
      // Requirement 12.8: Track processing status in database
      await this.processingJobModel.findOneAndUpdate(
        { jobId: job.id.toString() },
        {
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
        },
      );

      // Send completion notification
      // Requirement 12.8: Send completion notifications
      await this.notificationService.notifyVideoProcessingComplete(
        userId.toString(),
        contentId.toString(),
        content.title,
        processingTime,
      );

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
    } catch (error: any) {
      this.logger.error(
        `Compression job ${job.id} failed for content ${contentId} (attempt ${job.attemptsMade + 1}/${job.opts.attempts || 1}): ${error.message}`,
        error.stack,
      );

      // Requirement 12.7: Retain original file and log error if compression fails
      try {
        const content = await this.contentModel.findById(contentId);
        if (content) {
          // Only mark as failed if this is the last attempt
          const isLastAttempt = (job.attemptsMade + 1) >= (job.opts.attempts || 1);

          if (isLastAttempt) {
            // Requirement 12.7: Update Content status to 'failed' with error message
            content.status = 'failed';
            content.errorMessage = error.message;
            content.errorHistory.push(
              `${new Date().toISOString()}: Attempt ${job.attemptsMade + 1} - ${error.message}`
            );
            await content.save();

            this.logger.log(
              `Content ${contentId} marked as failed after ${job.attemptsMade + 1} attempts, ` +
              `original file retained at ${content.media.original.url}`
            );

            // Update processing job with failure status
            // Requirement 12.8: Track processing status in database
            await this.processingJobModel.findOneAndUpdate(
              { jobId: job.id.toString() },
              {
                $set: {
                  status: 'failed',
                  failedAt: new Date(),
                  error: error.message,
                },
                $push: {
                  errorHistory: `Attempt ${job.attemptsMade + 1}: ${error.message}`,
                },
              },
            );

            // Send failure notification
            // Requirement 12.8: Send completion notifications (including failures)
            await this.notificationService.notifyVideoProcessingFailed(
              userId.toString(),
              contentId.toString(),
              content.title,
              error.message,
            );
          } else {
            // Mark as retrying for non-final attempts
            // Requirement 4.9: Retry up to 3 times with exponential backoff
            const nextRetryDelay = Math.pow(2, job.attemptsMade) * 2000; // Exponential backoff: 2s, 4s, 8s
            const nextRetryAt = new Date(Date.now() + nextRetryDelay);

            // Add error to history but don't mark as failed yet
            content.errorHistory.push(
              `${new Date().toISOString()}: Attempt ${job.attemptsMade + 1} - ${error.message} (will retry)`
            );
            await content.save();

            await this.processingJobModel.findOneAndUpdate(
              { jobId: job.id.toString() },
              {
                $set: {
                  status: 'retrying',
                  nextRetryAt,
                },
                $push: {
                  errorHistory: `Attempt ${job.attemptsMade + 1}: ${error.message}`,
                },
              },
            );

            this.logger.log(
              `Content ${contentId} will be retried (attempt ${job.attemptsMade + 2}/${job.opts.attempts || 1}) in ${nextRetryDelay}ms`
            );
          }
        }
      } catch (updateError: any) {
        this.logger.error(`Failed to update content status: ${updateError.message}`);
      }

      throw error;
    }
  }

  /**
   * Download video from URL to temporary file
   */
  private async downloadVideo(url: string): Promise<string> {
    // For now, we'll assume the URL is accessible
    // In production, this would use the CDN service to download
    // For testing, we can use a local file path

    // If it's already a local path, return it
    if (url.startsWith('/') || url.startsWith('file://')) {
      return url.replace('file://', '');
    }

    // Otherwise, download from CDN
    // This is a placeholder - in production, implement actual download
    throw new Error('Remote video download not yet implemented. Use local file paths for testing.');
  }

  /**
   * Handle successful job completion
   */
  @OnQueueCompleted()
  onCompleted(job: Job<VideoCompressionJob>, result: any) {
    this.logger.log(
      `Compression job ${job.id} completed for content ${job.data.contentId}`,
    );
    this.logger.debug(`Result: ${JSON.stringify(result)}`);
  }

  /**
   * Handle job failure
   */
  @OnQueueFailed()
  onFailed(job: Job<VideoCompressionJob>, error: Error) {
    this.logger.error(
      `Compression job ${job.id} failed for content ${job.data.contentId}: ${error.message}`,
    );
  }
}
