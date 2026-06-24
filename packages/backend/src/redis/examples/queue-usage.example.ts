/**
 * Example implementations showing how to use the Redis queues
 * These are reference implementations for future development
 */

import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
import { QUEUE_NAMES } from '../redis.module';
import {
  UploadProcessingJobData,
  VideoCompressionJobData,
  ContentReplicationJobData,
  UploadProcessingJobResult,
  VideoCompressionJobResult,
  ContentReplicationJobResult,
} from '../types/queue.types';

// ============================================================================
// EXAMPLE 1: Upload Processing Service
// ============================================================================

@Injectable()
export class UploadProcessingService {
  constructor(
    @InjectQueue(QUEUE_NAMES.UPLOAD_PROCESSING)
    private readonly uploadQueue: Queue<UploadProcessingJobData>,
  ) {}

  /**
   * Queue an upload for processing after chunks are merged
   */
  async queueUploadProcessing(data: UploadProcessingJobData): Promise<string> {
    const job = await this.uploadQueue.add(data, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: 100,
      removeOnFail: false, // Keep failed jobs for debugging
    });

    return job.id.toString();
  }

  /**
   * Get upload processing job status
   */
  async getJobStatus(jobId: string): Promise<any> {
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
}

// ============================================================================
// EXAMPLE 2: Upload Processing Processor
// ============================================================================

@Processor(QUEUE_NAMES.UPLOAD_PROCESSING)
export class UploadProcessingProcessor {
  @Process()
  async handleUploadProcessing(
    job: Job<UploadProcessingJobData>,
  ): Promise<UploadProcessingJobResult> {
    const { uploadSessionId, userId, fileUrl, contentType } = job.data;

    try {
      // Step 1: Validate file (10%)
      await job.progress(10);
      // TODO: Implement file validation

      // Step 2: Extract metadata (30%)
      await job.progress(30);
      // TODO: Implement metadata extraction

      // Step 3: Generate thumbnail (50%)
      await job.progress(50);
      // TODO: Implement thumbnail generation

      // Step 4: Store in CDN (70%)
      await job.progress(70);
      // TODO: Implement CDN upload

      // Step 5: Create database record (90%)
      await job.progress(90);
      // TODO: Create content record in database

      // Step 6: Complete (100%)
      await job.progress(100);

      return {
        contentId: 'content-123', // Generated content ID
        status: 'success',
        processedUrl: 'https://cdn.pasaj.ir/...',
        thumbnailUrl: 'https://cdn.pasaj.ir/.../thumb.jpg',
      };
    } catch (error) {
      return {
        contentId: '',
        status: 'failed',
        error: error.message,
      };
    }
  }
}

// ============================================================================
// EXAMPLE 3: Video Compression Service
// ============================================================================

@Injectable()
export class VideoCompressionService {
  constructor(
    @InjectQueue(QUEUE_NAMES.VIDEO_COMPRESSION)
    private readonly videoQueue: Queue<VideoCompressionJobData>,
  ) {}

  /**
   * Queue a video for compression
   */
  async queueVideoCompression(
    contentId: string,
    userId: string,
    videoUrl: string,
    quality: 'low' | 'medium' | 'high' = 'medium',
  ): Promise<string> {
    const job = await this.videoQueue.add(
      {
        contentId,
        userId,
        videoUrl,
        quality,
        targetResolutions: ['480p', '720p', '1080p'],
        generateThumbnail: true,
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000, // Longer delay for video processing
        },
        timeout: 600000, // 10 minutes timeout
      },
    );

    return job.id.toString();
  }

  /**
   * Queue multiple videos for batch compression
   */
  async queueBatchCompression(
    videos: Array<{ contentId: string; userId: string; videoUrl: string }>,
  ): Promise<string[]> {
    const jobs = await this.videoQueue.addBulk(
      videos.map((video) => ({
        data: {
          ...video,
          quality: 'medium' as const,
          targetResolutions: ['480p', '720p', '1080p'] as const,
          generateThumbnail: true,
        },
        opts: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 5000,
          },
        },
      })),
    );

    return jobs.map((job) => job.id.toString());
  }
}

// ============================================================================
// EXAMPLE 4: Video Compression Processor
// ============================================================================

@Processor(QUEUE_NAMES.VIDEO_COMPRESSION)
export class VideoCompressionProcessor {
  @Process()
  async handleVideoCompression(
    job: Job<VideoCompressionJobData>,
  ): Promise<VideoCompressionJobResult> {
    const { contentId, videoUrl, quality, targetResolutions, generateThumbnail } =
      job.data;

    try {
      const variants = [];

      // Process each resolution
      for (let i = 0; i < targetResolutions.length; i++) {
        const resolution = targetResolutions[i];
        const progress = 20 + (i / targetResolutions.length) * 60;
        await job.progress(progress);

        // TODO: Implement FFmpeg compression
        // const compressedUrl = await this.compressVideo(videoUrl, resolution, quality);

        variants.push({
          quality: resolution,
          url: `https://cdn.pasaj.ir/.../${resolution}.mp4`,
          size: 1024000, // TODO: Get actual size
          resolution: resolution === '480p' ? '854x480' : '1280x720',
        });
      }

      // Generate thumbnail
      await job.progress(85);
      let thumbnailUrl: string | undefined;
      if (generateThumbnail) {
        // TODO: Implement thumbnail generation
        thumbnailUrl = 'https://cdn.pasaj.ir/.../thumb.jpg';
      }

      await job.progress(100);

      return {
        contentId,
        status: 'success',
        variants,
        thumbnailUrl,
      };
    } catch (error) {
      return {
        contentId,
        status: 'failed',
        error: error.message,
      };
    }
  }
}

// ============================================================================
// EXAMPLE 5: Content Replication Service
// ============================================================================

@Injectable()
export class ContentReplicationService {
  constructor(
    @InjectQueue(QUEUE_NAMES.CONTENT_REPLICATION)
    private readonly replicationQueue: Queue<ContentReplicationJobData>,
  ) {}

  /**
   * Queue content for replication between servers
   */
  async queueReplication(
    contentId: string,
    userId: string,
    sourceUrl: string,
    sourceServer: 'iran' | 'foreign',
    priority: 'high' | 'normal' | 'low' = 'normal',
  ): Promise<string> {
    const targetServer = sourceServer === 'iran' ? 'foreign' : 'iran';

    const job = await this.replicationQueue.add(
      {
        contentId,
        userId,
        sourceUrl,
        sourceServer,
        targetServer,
        priority,
      },
      {
        priority: priority === 'high' ? 1 : priority === 'normal' ? 5 : 10,
        attempts: 5, // More retries for replication
        backoff: {
          type: 'exponential',
          delay: 10000, // Longer delay for network operations
        },
        timeout: 1800000, // 30 minutes timeout for large files
      },
    );

    return job.id.toString();
  }

  /**
   * Get replication queue statistics
   */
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
}

// ============================================================================
// EXAMPLE 6: Content Replication Processor
// ============================================================================

@Processor(QUEUE_NAMES.CONTENT_REPLICATION)
export class ContentReplicationProcessor {
  @Process()
  async handleContentReplication(
    job: Job<ContentReplicationJobData>,
  ): Promise<ContentReplicationJobResult> {
    const { contentId, sourceUrl, sourceServer, targetServer } = job.data;

    try {
      // Step 1: Download from source (30%)
      await job.progress(30);
      // TODO: Download file from source server
      // const fileBuffer = await this.downloadFile(sourceUrl);

      // Step 2: Calculate checksum (50%)
      await job.progress(50);
      // TODO: Calculate SHA-256 checksum
      // const checksum = await this.calculateChecksum(fileBuffer);

      // Step 3: Upload to target (80%)
      await job.progress(80);
      // TODO: Upload to target server CDN
      // const replicatedUrl = await this.uploadToTarget(fileBuffer, targetServer);

      // Step 4: Verify checksum (95%)
      await job.progress(95);
      // TODO: Verify uploaded file checksum
      // await this.verifyChecksum(replicatedUrl, checksum);

      await job.progress(100);

      return {
        contentId,
        status: 'success',
        replicatedUrl: 'https://cdn.target.com/...',
        checksum: 'abc123...',
      };
    } catch (error) {
      return {
        contentId,
        status: 'failed',
        error: error.message,
      };
    }
  }
}

