import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { User, UserDocument } from '../schemas/user.schema';

const execAsync = promisify(exec);

export interface WatermarkOptions {
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  padding?: number;
  opacity?: number;
}

/**
 * Watermark Service
 *
 * Requirements:
 * - 3.7: WHERE Free tier is active, THE Auto_Upload_System SHALL apply a Watermark to all uploaded Content_Items
 * - 13.5: WHERE Free tier is active, THE Pasaj_Platform SHALL apply Watermark to all Content_Items
 * - 13.6: WHERE Starter tier or higher is active, THE Pasaj_Platform SHALL remove Watermark from Content_Items
 */
@Injectable()
export class WatermarkService {
  private readonly logger = new Logger(WatermarkService.name);
  private readonly watermarkPath: string;

  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {
    // Path to watermark image (will be created in assets directory)
    this.watermarkPath = path.join(__dirname, '../../assets/watermark.png');
  }

  /**
   * Check if user is on Free tier
   * Requirement 3.7, 13.5: Detect user subscription tier
   */
  async shouldApplyWatermark(userId: string): Promise<boolean> {
    try {
      const user = await this.userModel.findById(userId).exec();

      if (!user) {
        this.logger.warn(`User ${userId} not found, defaulting to watermark application`);
        return true; // Default to applying watermark if user not found
      }

      // Apply watermark only for Free tier
      const isFree = user.subscription.plan === 'free';

      this.logger.log(
        `User ${userId} subscription tier: ${user.subscription.plan}, apply watermark: ${isFree}`
      );

      return isFree;
    } catch (error: any) {
      this.logger.error(`Error checking subscription tier for user ${userId}: ${error.message}`);
      // Default to applying watermark on error for safety
      return true;
    }
  }

  /**
   * Apply watermark to video using FFmpeg
   *
   * Requirements:
   * - 3.7: Apply watermark to videos for Free tier
   * - 13.5: Position watermark in bottom-right corner
   *
   * @param inputPath Path to input video file
   * @param outputPath Path to output video file with watermark
   * @param options Watermark positioning options
   */
  async applyWatermarkToVideo(
    inputPath: string,
    outputPath: string,
    options: WatermarkOptions = {},
  ): Promise<void> {
    const {
      position = 'bottom-right',
      padding = 20,
      opacity = 0.7,
    } = options;

    try {
      this.logger.log(`Applying watermark to video: ${inputPath}`);

      // Verify watermark file exists
      await this.ensureWatermarkExists();

      // Calculate watermark position based on option
      const overlayPosition = this.getOverlayPosition(position, padding);

      // Build FFmpeg command to overlay watermark
      // -i: input video
      // -i: watermark image
      // -filter_complex: complex filter for overlay
      //   - format=rgba: ensure watermark has alpha channel
      //   - colorchannelmixer: adjust opacity
      //   - overlay: position watermark on video
      // -codec:a copy: copy audio without re-encoding
      const ffmpegCmd = [
        'ffmpeg',
        '-i', inputPath,
        '-i', this.watermarkPath,
        '-filter_complex',
        `"[1:v]format=rgba,colorchannelmixer=aa=${opacity}[watermark];[0:v][watermark]overlay=${overlayPosition}"`,
        '-codec:a copy',
        '-y', // Overwrite output file
        outputPath,
      ].join(' ');

      this.logger.debug(`FFmpeg watermark command: ${ffmpegCmd}`);

      const { stdout, stderr } = await execAsync(ffmpegCmd);
      this.logger.debug(`FFmpeg stdout: ${stdout}`);
      if (stderr) {
        this.logger.debug(`FFmpeg stderr: ${stderr}`);
      }

      // Verify output file was created
      const stats = await fs.stat(outputPath);
      if (stats.size === 0) {
        throw new Error('Watermarked video file is empty');
      }

      this.logger.log(`Watermark applied successfully: ${outputPath} (${stats.size} bytes)`);
    } catch (error: any) {
      this.logger.error(`Failed to apply watermark to video: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Apply watermark to image using FFmpeg
   *
   * Requirements:
   * - 3.7: Apply watermark to images for Free tier
   * - 13.5: Position watermark in bottom-right corner
   *
   * @param inputPath Path to input image file
   * @param outputPath Path to output image file with watermark
   * @param options Watermark positioning options
   */
  async applyWatermarkToImage(
    inputPath: string,
    outputPath: string,
    options: WatermarkOptions = {},
  ): Promise<void> {
    const {
      position = 'bottom-right',
      padding = 20,
      opacity = 0.7,
    } = options;

    try {
      this.logger.log(`Applying watermark to image: ${inputPath}`);

      // Verify watermark file exists
      await this.ensureWatermarkExists();

      // Calculate watermark position based on option
      const overlayPosition = this.getOverlayPosition(position, padding);

      // Build FFmpeg command to overlay watermark on image
      // Similar to video, but output is a single image
      const ffmpegCmd = [
        'ffmpeg',
        '-i', inputPath,
        '-i', this.watermarkPath,
        '-filter_complex',
        `"[1:v]format=rgba,colorchannelmixer=aa=${opacity}[watermark];[0:v][watermark]overlay=${overlayPosition}"`,
        '-frames:v 1', // Output single frame
        '-y', // Overwrite output file
        outputPath,
      ].join(' ');

      this.logger.debug(`FFmpeg watermark command: ${ffmpegCmd}`);

      const { stdout, stderr } = await execAsync(ffmpegCmd);
      this.logger.debug(`FFmpeg stdout: ${stdout}`);
      if (stderr) {
        this.logger.debug(`FFmpeg stderr: ${stderr}`);
      }

      // Verify output file was created
      const stats = await fs.stat(outputPath);
      if (stats.size === 0) {
        throw new Error('Watermarked image file is empty');
      }

      this.logger.log(`Watermark applied successfully: ${outputPath} (${stats.size} bytes)`);
    } catch (error: any) {
      this.logger.error(`Failed to apply watermark to image: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Apply watermark to all video variants
   *
   * @param variants Array of video variant paths
   * @param userId User ID to check subscription tier
   * @returns Array of watermarked variant paths
   */
  async applyWatermarkToVariants(
    variants: { path: string; resolution: string }[],
    userId: string,
  ): Promise<{ path: string; resolution: string }[]> {
    // Check if watermark should be applied
    const shouldWatermark = await this.shouldApplyWatermark(userId);

    if (!shouldWatermark) {
      this.logger.log(`User ${userId} is not on Free tier, skipping watermark`);
      return variants;
    }

    this.logger.log(`Applying watermark to ${variants.length} video variants for user ${userId}`);

    const watermarkedVariants: { path: string; resolution: string }[] = [];

    for (const variant of variants) {
      const tempDir = path.dirname(variant.path);
      const watermarkedPath = path.join(tempDir, `watermarked_${path.basename(variant.path)}`);

      try {
        await this.applyWatermarkToVideo(variant.path, watermarkedPath);

        // Replace original with watermarked version
        await fs.unlink(variant.path);
        await fs.rename(watermarkedPath, variant.path);

        watermarkedVariants.push(variant);

        this.logger.log(`Watermarked ${variant.resolution} variant: ${variant.path}`);
      } catch (error: any) {
        this.logger.error(
          `Failed to watermark ${variant.resolution} variant: ${error.message}`,
          error.stack
        );
        // If watermarking fails, keep the original variant
        watermarkedVariants.push(variant);
      }
    }

    return watermarkedVariants;
  }

  /**
   * Get FFmpeg overlay position string based on position option
   *
   * Requirement 13.5: Position watermark in bottom-right corner
   */
  private getOverlayPosition(position: string, padding: number): string {
    switch (position) {
      case 'bottom-right':
        // Position at bottom-right with padding
        // W = main video width, w = watermark width
        // H = main video height, h = watermark height
        return `W-w-${padding}:H-h-${padding}`;

      case 'bottom-left':
        return `${padding}:H-h-${padding}`;

      case 'top-right':
        return `W-w-${padding}:${padding}`;

      case 'top-left':
        return `${padding}:${padding}`;

      default:
        // Default to bottom-right
        return `W-w-${padding}:H-h-${padding}`;
    }
  }

  /**
   * Ensure watermark image exists, create if missing
   */
  private async ensureWatermarkExists(): Promise<void> {
    try {
      await fs.access(this.watermarkPath);
      this.logger.debug(`Watermark file exists: ${this.watermarkPath}`);
    } catch (error) {
      this.logger.warn(`Watermark file not found, creating default watermark: ${this.watermarkPath}`);
      await this.createDefaultWatermark();
    }
  }

  /**
   * Create a default watermark image using FFmpeg
   * Creates a semi-transparent PNG with "Pasaj Free" text
   */
  private async createDefaultWatermark(): Promise<void> {
    try {
      // Ensure assets directory exists
      const assetsDir = path.dirname(this.watermarkPath);
      await fs.mkdir(assetsDir, { recursive: true });

      // Create a watermark image with text using FFmpeg
      // This creates a 200x60 PNG with semi-transparent background and white text
      const ffmpegCmd = [
        'ffmpeg',
        '-f lavfi',
        '-i color=c=black@0.5:s=200x60:d=1',
        '-vf',
        '"drawtext=text=\'Pasaj Free\':fontcolor=white:fontsize=24:x=(w-text_w)/2:y=(h-text_h)/2"',
        '-frames:v 1',
        '-y',
        this.watermarkPath,
      ].join(' ');

      this.logger.debug(`Creating watermark with command: ${ffmpegCmd}`);

      await execAsync(ffmpegCmd);

      this.logger.log(`Default watermark created: ${this.watermarkPath}`);
    } catch (error: any) {
      this.logger.error(`Failed to create default watermark: ${error.message}`, error.stack);
      throw new Error(`Could not create watermark image: ${error.message}`);
    }
  }

  /**
   * Get watermark file path (for testing purposes)
   */
  getWatermarkPath(): string {
    return this.watermarkPath;
  }
}
