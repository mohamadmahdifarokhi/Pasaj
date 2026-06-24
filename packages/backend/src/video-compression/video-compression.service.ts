import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

const execAsync = promisify(exec);

export interface VideoCompressionJob {
  contentId: string;
  inputUrl: string;
  quality: 'low' | 'medium' | 'high';
  userId: string;
}

export interface VideoVariant {
  outputPath: string;
  resolution: string;
  width: number;
  height: number;
  size: number;
}

export interface CompressionResult {
  success: boolean;
  outputPath?: string;
  thumbnailPath?: string;
  variants?: VideoVariant[];
  metadata?: {
    duration: number;
    resolution: { width: number; height: number };
    size: number;
    codec: string;
  };
  error?: string;
}

/**
 * Video Compression Service
 *
 * Requirements:
 * - 12.1: Use FFmpeg to compress all uploaded video files
 * - 12.2: Encode videos with H.264 codec and AAC audio
 * - 12.3: Target maximum bitrate of 2 Mbps for 1080p videos
 * - 3.3: Compress videos using FFmpeg with H.264 codec
 */
@Injectable()
export class VideoCompressionService {
  private readonly logger = new Logger(VideoCompressionService.name);

  constructor(
    @InjectQueue('video-compression')
    private readonly compressionQueue: Queue<VideoCompressionJob>,
  ) {}

  /**
   * Queue a video for compression
   * Requirement 12.8: Process videos in background queue without blocking uploads
   */
  async queueCompression(job: VideoCompressionJob): Promise<string> {
    this.logger.log(`Queueing video compression for content ${job.contentId}`);

    const bullJob = await this.compressionQueue.add(job, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });

    return bullJob.id.toString();
  }

  /**
   * Compress video using FFmpeg with specified quality preset
   *
   * Quality presets:
   * - low: CRF 28 (Free tier)
   * - medium: CRF 25
   * - high: CRF 22 (Pro/Enterprise)
   *
   * Requirements:
   * - 12.2: H.264 codec with AAC audio
   * - 12.6: Preserve aspect ratio during compression
   */
  async compressVideo(
    inputPath: string,
    quality: 'low' | 'medium' | 'high',
  ): Promise<CompressionResult> {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-compression-'));
    const outputPath = path.join(tempDir, 'compressed.mp4');
    const thumbnailPath = path.join(tempDir, 'thumbnail.jpg');

    try {
      this.logger.log(`Compressing video: ${inputPath} with quality: ${quality}`);

      // Get quality settings
      const settings = this.getQualitySettings(quality);

      // Build FFmpeg command for compression
      // -i: input file
      // -c:v libx264: H.264 video codec
      // -preset: encoding speed/compression ratio tradeoff
      // -crf: Constant Rate Factor (quality level, lower = better)
      // -c:a aac: AAC audio codec
      // -b:a: audio bitrate
      // -vf scale=-2:HEIGHT: scale to target height, preserve aspect ratio (-2 ensures even dimensions)
      const ffmpegCmd = [
        'ffmpeg',
        '-i', inputPath,
        '-c:v libx264',
        `-preset ${settings.preset}`,
        `-crf ${settings.crf}`,
        settings.scale ? `-vf scale=-2:${settings.scale}` : '',
        '-c:a aac',
        `-b:a ${settings.audioBitrate}`,
        '-movflags +faststart', // Enable streaming
        '-y', // Overwrite output file
        outputPath,
      ].filter(Boolean).join(' ');

      this.logger.debug(`FFmpeg command: ${ffmpegCmd}`);

      // Execute compression
      const { stdout, stderr } = await execAsync(ffmpegCmd);
      this.logger.debug(`FFmpeg stdout: ${stdout}`);
      if (stderr) {
        this.logger.debug(`FFmpeg stderr: ${stderr}`);
      }

      // Generate thumbnail (Requirement 12.10)
      await this.generateThumbnail(inputPath, thumbnailPath);

      // Extract metadata
      const metadata = await this.extractMetadata(outputPath);

      // Verify compression was successful
      const stats = await fs.stat(outputPath);
      if (stats.size === 0) {
        throw new Error('Compressed file is empty');
      }

      this.logger.log(`Video compressed successfully: ${outputPath} (${stats.size} bytes)`);

      return {
        success: true,
        outputPath,
        thumbnailPath,
        metadata,
      };
    } catch (error: any) {
      this.logger.error(`Video compression failed: ${error.message}`, error.stack);

      // Extract FFmpeg-specific error details if available
      let detailedError = error.message;
      if (error.stderr) {
        // Parse FFmpeg stderr for specific error messages
        const ffmpegError = this.parseFFmpegError(error.stderr);
        if (ffmpegError) {
          detailedError = `${error.message} - FFmpeg: ${ffmpegError}`;
        }
      }

      // Clean up temp directory on error
      try {
        await fs.rm(tempDir, { recursive: true, force: true });
      } catch (cleanupError) {
        this.logger.warn(`Failed to clean up temp directory: ${cleanupError}`);
      }

      return {
        success: false,
        error: detailedError,
      };
    }
  }

  /**
   * Generate multi-resolution video variants
   *
   * Requirements:
   * - 12.4: Generate 1080p, 720p, and 480p variants
   * - 12.6: Maintain aspect ratio during scaling
   *
   * @param inputPath Path to the input video file
   * @param quality Quality preset to use for encoding
   * @returns CompressionResult with all variants
   */
  async generateMultiResolutionVariants(
    inputPath: string,
    quality: 'low' | 'medium' | 'high',
  ): Promise<CompressionResult> {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-compression-'));
    const thumbnailPath = path.join(tempDir, 'thumbnail.jpg');

    try {
      this.logger.log(`Generating multi-resolution variants for: ${inputPath} with quality: ${quality}`);

      // Get original video metadata to determine which resolutions to generate
      const originalMetadata = await this.extractMetadata(inputPath);
      const originalHeight = originalMetadata.resolution.height;
      const originalWidth = originalMetadata.resolution.width;

      this.logger.log(`Original resolution: ${originalWidth}x${originalHeight}`);

      // Define target resolutions (height-based)
      const targetResolutions = [
        { name: '1080p', height: 1080 },
        { name: '720p', height: 720 },
        { name: '480p', height: 480 },
      ];

      // Filter resolutions to only include those smaller than or equal to original
      const resolutionsToGenerate = targetResolutions.filter(
        (res) => res.height <= originalHeight
      );

      if (resolutionsToGenerate.length === 0) {
        // If original is smaller than 480p, just use the original resolution
        resolutionsToGenerate.push({
          name: `${originalHeight}p`,
          height: originalHeight,
        });
      }

      this.logger.log(
        `Generating ${resolutionsToGenerate.length} variants: ${resolutionsToGenerate.map((r) => r.name).join(', ')}`
      );

      // Get quality settings
      const settings = this.getQualitySettings(quality);

      // Generate each resolution variant
      const variants: VideoVariant[] = [];

      for (const resolution of resolutionsToGenerate) {
        const variantPath = path.join(tempDir, `${resolution.name}.mp4`);

        // Build FFmpeg command for this resolution
        // -vf scale=-2:HEIGHT: scale to target height, preserve aspect ratio (-2 ensures even dimensions)
        const ffmpegCmd = [
          'ffmpeg',
          '-i', inputPath,
          '-c:v libx264',
          `-preset ${settings.preset}`,
          `-crf ${settings.crf}`,
          `-vf scale=-2:${resolution.height}`,
          '-c:a aac',
          `-b:a ${settings.audioBitrate}`,
          '-movflags +faststart', // Enable streaming
          '-y', // Overwrite output file
          variantPath,
        ].join(' ');

        this.logger.debug(`FFmpeg command for ${resolution.name}: ${ffmpegCmd}`);

        // Execute compression
        const { stdout, stderr } = await execAsync(ffmpegCmd);
        this.logger.debug(`FFmpeg stdout: ${stdout}`);
        if (stderr) {
          this.logger.debug(`FFmpeg stderr: ${stderr}`);
        }

        // Get metadata for this variant
        const variantMetadata = await this.extractMetadata(variantPath);
        const variantStats = await fs.stat(variantPath);

        if (variantStats.size === 0) {
          throw new Error(`Variant ${resolution.name} file is empty`);
        }

        variants.push({
          outputPath: variantPath,
          resolution: resolution.name,
          width: variantMetadata.resolution.width,
          height: variantMetadata.resolution.height,
          size: variantStats.size,
        });

        this.logger.log(
          `Generated ${resolution.name} variant: ${variantMetadata.resolution.width}x${variantMetadata.resolution.height} (${variantStats.size} bytes)`
        );
      }

      // Generate thumbnail (Requirement 12.10)
      await this.generateThumbnail(inputPath, thumbnailPath);

      this.logger.log(`Successfully generated ${variants.length} video variants`);

      return {
        success: true,
        variants,
        thumbnailPath,
        metadata: originalMetadata,
      };
    } catch (error: any) {
      this.logger.error(`Multi-resolution variant generation failed: ${error.message}`, error.stack);

      // Extract FFmpeg-specific error details if available
      let detailedError = error.message;
      if (error.stderr) {
        const ffmpegError = this.parseFFmpegError(error.stderr);
        if (ffmpegError) {
          detailedError = `${error.message} - FFmpeg: ${ffmpegError}`;
        }
      }

      // Clean up temp directory on error
      try {
        await fs.rm(tempDir, { recursive: true, force: true });
      } catch (cleanupError) {
        this.logger.warn(`Failed to clean up temp directory: ${cleanupError}`);
      }

      return {
        success: false,
        error: detailedError,
      };
    }
  }

  /**
   * Generate thumbnail from video
   * Requirement 12.10: Generate thumbnail image from first frame of each video
   */
  async generateThumbnail(inputPath: string, outputPath: string): Promise<void> {
    this.logger.log(`Generating thumbnail for: ${inputPath}`);

    // Get video duration to determine appropriate timestamp
    const metadata = await this.extractMetadata(inputPath);
    const duration = metadata.duration;

    // For very short videos (< 2 seconds), extract from 0.1 seconds
    // For longer videos, extract from 1 second mark
    const timestamp = duration < 2 ? '00:00:00.1' : '00:00:01';

    // Extract frame at appropriate timestamp, scale to 360p
    const ffmpegCmd = [
      'ffmpeg',
      '-i', inputPath,
      `-ss ${timestamp}`,
      '-vframes 1',
      '-vf scale=-2:360',
      '-y',
      outputPath,
    ].join(' ');

    await execAsync(ffmpegCmd);
    this.logger.log(`Thumbnail generated: ${outputPath}`);
  }

  /**
   * Extract video metadata using FFprobe
   */
  async extractMetadata(videoPath: string): Promise<{
    duration: number;
    resolution: { width: number; height: number };
    size: number;
    codec: string;
  }> {
    this.logger.log(`Extracting metadata from: ${videoPath}`);

    // Use ffprobe to get video information
    const ffprobeCmd = [
      'ffprobe',
      '-v error',
      '-select_streams v:0',
      '-show_entries stream=width,height,codec_name,duration',
      '-show_entries format=size',
      '-of json',
      videoPath,
    ].join(' ');

    const { stdout } = await execAsync(ffprobeCmd);
    const probeData = JSON.parse(stdout);

    const stream = probeData.streams?.[0] || {};
    const format = probeData.format || {};

    const stats = await fs.stat(videoPath);

    return {
      duration: parseFloat(stream.duration || format.duration || 0),
      resolution: {
        width: parseInt(stream.width || 0),
        height: parseInt(stream.height || 0),
      },
      size: stats.size,
      codec: stream.codec_name || 'unknown',
    };
  }

  /**
   * Get quality settings based on preset
   *
   * Requirements:
   * - Task 5.1: Implement quality presets: low (CRF 28), medium (CRF 25), high (CRF 22)
   * - 12.3: Target maximum bitrate of 2 Mbps for 1080p videos
   */
  private getQualitySettings(quality: 'low' | 'medium' | 'high'): {
    crf: number;
    preset: string;
    scale?: number;
    audioBitrate: string;
  } {
    switch (quality) {
      case 'low':
        // Free tier: CRF 28, scale to 720p, lower audio bitrate
        return {
          crf: 28,
          preset: 'medium',
          scale: 720,
          audioBitrate: '96k',
        };
      case 'medium':
        // Standard tier: CRF 25, no scaling
        return {
          crf: 25,
          preset: 'medium',
          audioBitrate: '128k',
        };
      case 'high':
        // Pro/Enterprise tier: CRF 22, slower preset for better compression
        return {
          crf: 22,
          preset: 'slow',
          audioBitrate: '128k',
        };
      default:
        return {
          crf: 25,
          preset: 'medium',
          audioBitrate: '128k',
        };
    }
  }

  /**
   * Parse FFmpeg error output to extract meaningful error messages
   * Requirement 12.7: Catch FFmpeg errors and log details
   */
  private parseFFmpegError(stderr: string): string | null {
    if (!stderr) return null;

    // Common FFmpeg error patterns
    const errorPatterns = [
      /Error while (opening|decoding|encoding) (.*?):/i,
      /Invalid (.*?) found/i,
      /Could not (.*?):/i,
      /Unsupported (.*?)$/i,
      /(.*?) not found/i,
      /Conversion failed!/i,
      /Error initializing (.*?)$/i,
      /Unknown (.*?)$/i,
    ];

    // Try to match error patterns
    for (const pattern of errorPatterns) {
      const match = stderr.match(pattern);
      if (match) {
        return match[0].trim();
      }
    }

    // If no specific pattern matched, try to extract the last error line
    const lines = stderr.split('\n').filter(line =>
      line.toLowerCase().includes('error') ||
      line.toLowerCase().includes('failed')
    );

    if (lines.length > 0) {
      return lines[lines.length - 1].trim();
    }

    return null;
  }

  /**
   * Clean up temporary files
   */
  async cleanupTempFiles(dirPath: string): Promise<void> {
    try {
      await fs.rm(dirPath, { recursive: true, force: true });
      this.logger.log(`Cleaned up temp directory: ${dirPath}`);
    } catch (error: any) {
      this.logger.warn(`Failed to clean up temp directory ${dirPath}: ${error.message}`);
    }
  }
}
