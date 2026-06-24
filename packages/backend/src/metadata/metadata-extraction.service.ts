import { Injectable, Logger } from '@nestjs/common';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';

const execAsync = promisify(exec);

export interface VideoMetadata {
  duration: number;
  resolution: { width: number; height: number };
  size: number;
  format: string;
  codec: string;
  bitrate?: number;
  frameRate?: number;
  audioCodec?: string;
  audioBitrate?: number;
}

export interface ImageMetadata {
  resolution: { width: number; height: number };
  size: number;
  format: string;
  colorSpace?: string;
  hasAlpha?: boolean;
}

export type MediaMetadata = VideoMetadata | ImageMetadata;

/**
 * Metadata Extraction Service
 *
 * Extracts metadata from video and image files using FFprobe
 *
 * Requirements:
 * - Task 5.5: Extract video duration, resolution, codec
 * - Task 5.5: Calculate file size and format
 * - Task 5.5: Store metadata in Content model
 * - Requirement 3.5: Create Content_Item within 10 seconds after upload completes
 */
@Injectable()
export class MetadataExtractionService {
  private readonly logger = new Logger(MetadataExtractionService.name);

  /**
   * Extract metadata from a video file
   *
   * Extracts:
   * - Duration (in seconds)
   * - Resolution (width x height)
   * - File size (in bytes)
   * - Format (container format)
   * - Video codec
   * - Bitrate (optional)
   * - Frame rate (optional)
   * - Audio codec (optional)
   * - Audio bitrate (optional)
   *
   * @param filePath Path to the video file
   * @returns VideoMetadata object
   */
  async extractVideoMetadata(filePath: string): Promise<VideoMetadata> {
    this.logger.log(`Extracting video metadata from: ${filePath}`);

    try {
      // Verify file exists
      await fs.access(filePath);

      // Use ffprobe to get comprehensive video information
      // First, get video stream info
      const videoProbeCmd = [
        'ffprobe',
        '-v error',
        '-select_streams v:0',
        '-show_entries',
        'stream=width,height,codec_name,duration,bit_rate,r_frame_rate',
        '-of json',
        `"${filePath}"`,
      ].join(' ');

      // Then get audio stream info
      const audioProbeCmd = [
        'ffprobe',
        '-v error',
        '-select_streams a:0',
        '-show_entries',
        'stream=codec_name,bit_rate',
        '-of json',
        `"${filePath}"`,
      ].join(' ');

      // And get format info
      const formatProbeCmd = [
        'ffprobe',
        '-v error',
        '-show_entries',
        'format=format_name,size,duration,bit_rate',
        '-of json',
        `"${filePath}"`,
      ].join(' ');

      const [videoResult, audioResult, formatResult] = await Promise.all([
        execAsync(videoProbeCmd),
        execAsync(audioProbeCmd).catch(() => ({ stdout: '{"streams":[]}' })), // Audio is optional
        execAsync(formatProbeCmd),
      ]);

      const videoData = JSON.parse(videoResult.stdout);
      const audioData = JSON.parse(audioResult.stdout);
      const formatData = JSON.parse(formatResult.stdout);

      // Extract video stream data
      const videoStream = videoData.streams?.[0] || {};
      const audioStream = audioData.streams?.[0] || {};
      const format = formatData.format || {};

      // Get file stats for accurate size
      const stats = await fs.stat(filePath);

      // Parse frame rate (format: "30/1" or "30000/1001")
      let frameRate: number | undefined;
      if (videoStream.r_frame_rate) {
        const [num, den] = videoStream.r_frame_rate.split('/').map(Number);
        if (den && den !== 0) {
          frameRate = num / den;
        }
      }

      const metadata: VideoMetadata = {
        duration: parseFloat(videoStream.duration || format.duration || 0),
        resolution: {
          width: parseInt(videoStream.width || 0),
          height: parseInt(videoStream.height || 0),
        },
        size: stats.size,
        format: format.format_name || 'unknown',
        codec: videoStream.codec_name || 'unknown',
        bitrate: parseInt(videoStream.bit_rate || format.bit_rate || 0) || undefined,
        frameRate: frameRate,
        audioCodec: audioStream.codec_name || undefined,
        audioBitrate: parseInt(audioStream.bit_rate || 0) || undefined,
      };

      this.logger.log(
        `Video metadata extracted: ${metadata.resolution.width}x${metadata.resolution.height}, ` +
        `${metadata.duration.toFixed(2)}s, ${metadata.codec}, ${this.formatBytes(metadata.size)}`,
      );

      return metadata;
    } catch (error: any) {
      this.logger.error(`Failed to extract video metadata: ${error.message}`, error.stack);
      throw new Error(`Video metadata extraction failed: ${error.message}`);
    }
  }

  /**
   * Extract metadata from an image file
   *
   * Extracts:
   * - Resolution (width x height)
   * - File size (in bytes)
   * - Format (image format)
   * - Color space (optional)
   * - Alpha channel presence (optional)
   *
   * @param filePath Path to the image file
   * @returns ImageMetadata object
   */
  async extractImageMetadata(filePath: string): Promise<ImageMetadata> {
    this.logger.log(`Extracting image metadata from: ${filePath}`);

    try {
      // Verify file exists
      await fs.access(filePath);

      // Use ffprobe to get image information
      const ffprobeCmd = [
        'ffprobe',
        '-v error',
        '-select_streams v:0',
        '-show_entries',
        'stream=width,height,codec_name,pix_fmt',
        '-of json',
        `"${filePath}"`,
      ].join(' ');

      const { stdout } = await execAsync(ffprobeCmd);
      const probeData = JSON.parse(stdout);

      const stream = probeData.streams?.[0] || {};

      // Get file stats for size
      const stats = await fs.stat(filePath);

      // Determine format from file extension
      const ext = path.extname(filePath).toLowerCase().replace('.', '');
      const formatMap: { [key: string]: string } = {
        jpg: 'jpeg',
        jpeg: 'jpeg',
        png: 'png',
        gif: 'gif',
        webp: 'webp',
        bmp: 'bmp',
        tiff: 'tiff',
        tif: 'tiff',
      };
      const format = formatMap[ext] || stream.codec_name || 'unknown';

      // Check if image has alpha channel
      const pixelFormat = stream.pix_fmt || '';
      const hasAlpha = pixelFormat.includes('a') || format === 'png';

      const metadata: ImageMetadata = {
        resolution: {
          width: parseInt(stream.width || 0),
          height: parseInt(stream.height || 0),
        },
        size: stats.size,
        format,
        colorSpace: pixelFormat || undefined,
        hasAlpha,
      };

      this.logger.log(
        `Image metadata extracted: ${metadata.resolution.width}x${metadata.resolution.height}, ` +
        `${format}, ${this.formatBytes(metadata.size)}`,
      );

      return metadata;
    } catch (error: any) {
      this.logger.error(`Failed to extract image metadata: ${error.message}`, error.stack);
      throw new Error(`Image metadata extraction failed: ${error.message}`);
    }
  }

  /**
   * Extract metadata from a media file (auto-detects type)
   *
   * Automatically determines if the file is a video or image and extracts appropriate metadata
   *
   * @param filePath Path to the media file
   * @param type Optional type hint ('video' or 'image')
   * @returns MediaMetadata object
   */
  async extractMetadata(
    filePath: string,
    type?: 'video' | 'image',
  ): Promise<MediaMetadata> {
    // If type is provided, use it
    if (type === 'video') {
      return this.extractVideoMetadata(filePath);
    } else if (type === 'image') {
      return this.extractImageMetadata(filePath);
    }

    // Otherwise, detect type from file extension
    const ext = path.extname(filePath).toLowerCase();
    const videoExtensions = ['.mp4', '.mov', '.avi', '.mkv', '.webm', '.flv', '.wmv', '.m4v'];
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.tiff', '.tif'];

    if (videoExtensions.includes(ext)) {
      return this.extractVideoMetadata(filePath);
    } else if (imageExtensions.includes(ext)) {
      return this.extractImageMetadata(filePath);
    } else {
      throw new Error(`Unsupported file type: ${ext}`);
    }
  }

  /**
   * Validate that FFprobe is available
   *
   * @returns true if FFprobe is available, false otherwise
   */
  async isFFprobeAvailable(): Promise<boolean> {
    try {
      await execAsync('ffprobe -version');
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Format bytes to human-readable string
   */
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }
}
