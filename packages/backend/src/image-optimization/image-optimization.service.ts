import { Injectable, Logger } from '@nestjs/common';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

const execAsync = promisify(exec);

export interface ImageOptimizationOptions {
  convertToWebP?: boolean;
  generateResponsiveSizes?: boolean;
  optimizeJpegPng?: boolean;
  quality?: number;
}

export interface ResponsiveImageSize {
  name: string;
  width: number;
  outputPath: string;
  size: number;
  format: string;
}

export interface ImageOptimizationResult {
  success: boolean;
  originalPath?: string;
  webpPath?: string;
  responsiveSizes?: ResponsiveImageSize[];
  optimizedPath?: string;
  metadata?: {
    originalSize: number;
    optimizedSize: number;
    reductionPercent: number;
    resolution: { width: number; height: number };
    format: string;
  };
  error?: string;
}

/**
 * Image Optimization Service
 *
 * Requirements:
 * - 16.4: Convert images to WebP format
 * - 16.4: Generate responsive image sizes
 * - 16.4: Optimize JPEG/PNG compression
 */
@Injectable()
export class ImageOptimizationService {
  private readonly logger = new Logger(ImageOptimizationService.name);

  /**
   * Optimize image with all available optimizations
   *
   * Requirements:
   * - 16.4: Convert images to WebP format
   * - 16.4: Generate responsive image sizes
   * - 16.4: Optimize JPEG/PNG compression
   *
   * @param inputPath Path to input image file
   * @param options Optimization options
   * @returns ImageOptimizationResult with all optimized variants
   */
  async optimizeImage(
    inputPath: string,
    options: ImageOptimizationOptions = {},
  ): Promise<ImageOptimizationResult> {
    const {
      convertToWebP = true,
      generateResponsiveSizes = true,
      optimizeJpegPng = true,
      quality = 85,
    } = options;

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'image-optimization-'));

    try {
      this.logger.log(`Optimizing image: ${inputPath}`);

      // Get original image metadata
      const originalMetadata = await this.extractImageMetadata(inputPath);
      const originalStats = await fs.stat(inputPath);
      const originalSize = originalStats.size;

      this.logger.log(
        `Original image: ${originalMetadata.resolution.width}x${originalMetadata.resolution.height}, ` +
        `${originalMetadata.format}, ${originalSize} bytes`,
      );

      const result: ImageOptimizationResult = {
        success: true,
        originalPath: inputPath,
        metadata: {
          originalSize,
          optimizedSize: 0,
          reductionPercent: 0,
          resolution: originalMetadata.resolution,
          format: originalMetadata.format,
        },
      };

      // Convert to WebP format (Requirement 16.4)
      if (convertToWebP) {
        const webpPath = path.join(tempDir, 'optimized.webp');
        await this.convertToWebP(inputPath, webpPath, quality);

        const webpStats = await fs.stat(webpPath);
        result.webpPath = webpPath;

        this.logger.log(`WebP conversion complete: ${webpStats.size} bytes`);
      }

      // Generate responsive image sizes (Requirement 16.4)
      if (generateResponsiveSizes) {
        result.responsiveSizes = await this.generateResponsiveSizes(
          inputPath,
          tempDir,
          quality,
          convertToWebP,
        );

        this.logger.log(`Generated ${result.responsiveSizes.length} responsive sizes`);
      }

      // Optimize JPEG/PNG compression (Requirement 16.4)
      if (optimizeJpegPng) {
        const ext = path.extname(inputPath).toLowerCase();
        const optimizedPath = path.join(tempDir, `optimized${ext}`);

        if (ext === '.jpg' || ext === '.jpeg') {
          await this.optimizeJpeg(inputPath, optimizedPath, quality);
        } else if (ext === '.png') {
          await this.optimizePng(inputPath, optimizedPath);
        }

        const optimizedStats = await fs.stat(optimizedPath);
        result.optimizedPath = optimizedPath;

        if (result.metadata) {
          result.metadata.optimizedSize = optimizedStats.size;
          result.metadata.reductionPercent =
            ((originalSize - optimizedStats.size) / originalSize) * 100;
        }

        this.logger.log(
          `Optimization complete: ${optimizedStats.size} bytes ` +
          `(${result.metadata?.reductionPercent.toFixed(1)}% reduction)`,
        );
      }

      return result;
    } catch (error: any) {
      this.logger.error(`Image optimization failed: ${error.message}`, error.stack);

      // Clean up temp directory on error
      try {
        await fs.rm(tempDir, { recursive: true, force: true });
      } catch (cleanupError) {
        this.logger.warn(`Failed to clean up temp directory: ${cleanupError}`);
      }

      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Convert image to WebP format using FFmpeg
   *
   * Requirement 16.4: Convert images to WebP format
   *
   * @param inputPath Path to input image
   * @param outputPath Path to output WebP image
   * @param quality Quality level (0-100)
   */
  async convertToWebP(
    inputPath: string,
    outputPath: string,
    quality: number = 85,
  ): Promise<void> {
    this.logger.log(`Converting to WebP: ${inputPath} (quality: ${quality})`);

    // Use FFmpeg to convert to WebP
    // -q:v: quality level for WebP (0-100, higher is better)
    const ffmpegCmd = [
      'ffmpeg',
      '-i', inputPath,
      '-c:v libwebp',
      `-q:v ${quality}`,
      '-y', // Overwrite output file
      outputPath,
    ].join(' ');

    this.logger.debug(`FFmpeg command: ${ffmpegCmd}`);

    const { stdout, stderr } = await execAsync(ffmpegCmd);
    this.logger.debug(`FFmpeg stdout: ${stdout}`);
    if (stderr) {
      this.logger.debug(`FFmpeg stderr: ${stderr}`);
    }

    // Verify output file was created
    const stats = await fs.stat(outputPath);
    if (stats.size === 0) {
      throw new Error('WebP conversion produced empty file');
    }

    this.logger.log(`WebP conversion complete: ${outputPath} (${stats.size} bytes)`);
  }

  /**
   * Generate responsive image sizes
   *
   * Requirement 16.4: Generate responsive image sizes
   *
   * Generates multiple sizes: thumbnail (150px), small (480px), medium (768px), large (1200px)
   *
   * @param inputPath Path to input image
   * @param outputDir Directory for output files
   * @param quality Quality level for compression
   * @param useWebP Whether to generate WebP format
   * @returns Array of responsive image sizes
   */
  async generateResponsiveSizes(
    inputPath: string,
    outputDir: string,
    quality: number = 85,
    useWebP: boolean = true,
  ): Promise<ResponsiveImageSize[]> {
    this.logger.log(`Generating responsive sizes for: ${inputPath}`);

    // Get original image dimensions
    const metadata = await this.extractImageMetadata(inputPath);
    const originalWidth = metadata.resolution.width;

    // Define responsive sizes (width-based)
    const targetSizes = [
      { name: 'thumbnail', width: 150 },
      { name: 'small', width: 480 },
      { name: 'medium', width: 768 },
      { name: 'large', width: 1200 },
    ];

    // Filter sizes to only include those smaller than or equal to original
    const sizesToGenerate = targetSizes.filter((size) => size.width <= originalWidth);

    if (sizesToGenerate.length === 0) {
      // If original is smaller than thumbnail, just use the original size
      sizesToGenerate.push({
        name: 'original',
        width: originalWidth,
      });
    }

    this.logger.log(
      `Generating ${sizesToGenerate.length} sizes: ${sizesToGenerate.map((s) => s.name).join(', ')}`,
    );

    const responsiveSizes: ResponsiveImageSize[] = [];

    for (const size of sizesToGenerate) {
      const format = useWebP ? 'webp' : path.extname(inputPath).substring(1);
      const sizePath = path.join(outputDir, `${size.name}.${format}`);

      // Build FFmpeg command to resize image
      // -vf scale=WIDTH:-2: scale to target width, preserve aspect ratio (-2 ensures even dimensions)
      const ffmpegCmd = [
        'ffmpeg',
        '-i', inputPath,
        '-vf', `scale=${size.width}:-2`,
        useWebP ? '-c:v libwebp' : '',
        useWebP ? `-q:v ${quality}` : `-q:v ${Math.round(quality / 10)}`,
        '-y', // Overwrite output file
        sizePath,
      ].filter(Boolean).join(' ');

      this.logger.debug(`FFmpeg command for ${size.name}: ${ffmpegCmd}`);

      const { stdout, stderr } = await execAsync(ffmpegCmd);
      this.logger.debug(`FFmpeg stdout: ${stdout}`);
      if (stderr) {
        this.logger.debug(`FFmpeg stderr: ${stderr}`);
      }

      // Get metadata for this size
      const sizeMetadata = await this.extractImageMetadata(sizePath);
      const sizeStats = await fs.stat(sizePath);

      if (sizeStats.size === 0) {
        throw new Error(`Responsive size ${size.name} file is empty`);
      }

      responsiveSizes.push({
        name: size.name,
        width: sizeMetadata.resolution.width,
        outputPath: sizePath,
        size: sizeStats.size,
        format,
      });

      this.logger.log(
        `Generated ${size.name} size: ${sizeMetadata.resolution.width}x${sizeMetadata.resolution.height} ` +
        `(${sizeStats.size} bytes)`,
      );
    }

    return responsiveSizes;
  }

  /**
   * Optimize JPEG compression using FFmpeg
   *
   * Requirement 16.4: Optimize JPEG/PNG compression
   *
   * @param inputPath Path to input JPEG
   * @param outputPath Path to output optimized JPEG
   * @param quality Quality level (0-100)
   */
  async optimizeJpeg(
    inputPath: string,
    outputPath: string,
    quality: number = 85,
  ): Promise<void> {
    this.logger.log(`Optimizing JPEG: ${inputPath} (quality: ${quality})`);

    // Use FFmpeg to optimize JPEG
    // -q:v: quality level (2-31, lower is better quality)
    // Convert quality from 0-100 scale to 2-31 scale
    const ffmpegQuality = Math.round(2 + ((100 - quality) / 100) * 29);

    const ffmpegCmd = [
      'ffmpeg',
      '-i', inputPath,
      '-q:v', ffmpegQuality.toString(),
      '-y', // Overwrite output file
      outputPath,
    ].join(' ');

    this.logger.debug(`FFmpeg command: ${ffmpegCmd}`);

    const { stdout, stderr } = await execAsync(ffmpegCmd);
    this.logger.debug(`FFmpeg stdout: ${stdout}`);
    if (stderr) {
      this.logger.debug(`FFmpeg stderr: ${stderr}`);
    }

    // Verify output file was created
    const stats = await fs.stat(outputPath);
    if (stats.size === 0) {
      throw new Error('JPEG optimization produced empty file');
    }

    this.logger.log(`JPEG optimization complete: ${outputPath} (${stats.size} bytes)`);
  }

  /**
   * Optimize PNG compression using FFmpeg
   *
   * Requirement 16.4: Optimize JPEG/PNG compression
   *
   * @param inputPath Path to input PNG
   * @param outputPath Path to output optimized PNG
   */
  async optimizePng(inputPath: string, outputPath: string): Promise<void> {
    this.logger.log(`Optimizing PNG: ${inputPath}`);

    // Use FFmpeg to optimize PNG
    // PNG optimization with compression level 9 (maximum compression)
    const ffmpegCmd = [
      'ffmpeg',
      '-i', inputPath,
      '-compression_level 9',
      '-y', // Overwrite output file
      outputPath,
    ].join(' ');

    this.logger.debug(`FFmpeg command: ${ffmpegCmd}`);

    const { stdout, stderr } = await execAsync(ffmpegCmd);
    this.logger.debug(`FFmpeg stdout: ${stdout}`);
    if (stderr) {
      this.logger.debug(`FFmpeg stderr: ${stderr}`);
    }

    // Verify output file was created
    const stats = await fs.stat(outputPath);
    if (stats.size === 0) {
      throw new Error('PNG optimization produced empty file');
    }

    this.logger.log(`PNG optimization complete: ${outputPath} (${stats.size} bytes)`);
  }

  /**
   * Extract image metadata using FFprobe
   *
   * @param imagePath Path to image file
   * @returns Image metadata
   */
  async extractImageMetadata(imagePath: string): Promise<{
    resolution: { width: number; height: number };
    format: string;
    size: number;
  }> {
    this.logger.log(`Extracting metadata from: ${imagePath}`);

    // Use ffprobe to get image information
    const ffprobeCmd = [
      'ffprobe',
      '-v error',
      '-select_streams v:0',
      '-show_entries stream=width,height,codec_name',
      '-show_entries format=format_name,size',
      '-of json',
      imagePath,
    ].join(' ');

    const { stdout } = await execAsync(ffprobeCmd);
    const probeData = JSON.parse(stdout);

    const stream = probeData.streams?.[0] || {};
    const format = probeData.format || {};

    const stats = await fs.stat(imagePath);

    return {
      resolution: {
        width: parseInt(stream.width || 0),
        height: parseInt(stream.height || 0),
      },
      format: stream.codec_name || format.format_name || 'unknown',
      size: stats.size,
    };
  }

  /**
   * Clean up temporary files
   *
   * @param dirPath Directory path to clean up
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
