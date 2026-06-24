import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CDNService } from '../cdn/cdn.service';
import sharp from 'sharp';
import * as crypto from 'crypto';

/**
 * Product Image Service
 * Handles product image uploads, thumbnail generation, and CDN storage
 * Requirements: 5.1 (Product image management)
 */
@Injectable()
export class ProductImageService {
  private readonly logger = new Logger(ProductImageService.name);
  private readonly THUMBNAIL_WIDTH = 300;
  private readonly THUMBNAIL_HEIGHT = 300;
  private readonly MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB
  private readonly ALLOWED_FORMATS = ['jpeg', 'jpg', 'png', 'webp'];

  constructor(
    private readonly cdnService: CDNService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Upload a product image to CDN and generate thumbnail
   * Requirements: 5.1 (Upload images to CDN, Generate thumbnails)
   */
  async uploadProductImage(
    buffer: Buffer,
    fileName: string,
    userId: string,
  ): Promise<{
    originalUrl: string;
    thumbnailUrl: string;
    width: number;
    height: number;
    size: number;
  }> {
    this.logger.log(`Uploading product image: ${fileName} for user ${userId}`);

    // Validate file size
    if (buffer.length > this.MAX_IMAGE_SIZE) {
      throw new BadRequestException(
        `Image size exceeds maximum allowed: ${this.formatBytes(this.MAX_IMAGE_SIZE)}`,
      );
    }

    // Validate and process image
    let image: sharp.Sharp;
    try {
      image = sharp(buffer);
      const metadata = await image.metadata();

      // Validate format
      if (!metadata.format || !this.ALLOWED_FORMATS.includes(metadata.format)) {
        throw new BadRequestException(
          `Unsupported image format. Allowed formats: ${this.ALLOWED_FORMATS.join(', ')}`,
        );
      }

      this.logger.debug(
        `Image metadata: ${metadata.width}x${metadata.height}, format: ${metadata.format}, size: ${buffer.length} bytes`,
      );
    } catch (error) {
      this.logger.error(`Failed to process image: ${error.message}`);
      throw new BadRequestException(`Invalid image file: ${error.message}`);
    }

    try {
      // Get image metadata
      const metadata = await image.metadata();

      // Optimize original image (convert to WebP for better compression)
      const optimizedBuffer = await image
        .webp({ quality: 90 })
        .toBuffer();

      // Generate unique filename
      const timestamp = Date.now();
      const random = crypto.randomBytes(8).toString('hex');
      const originalFileName = `product-${timestamp}-${random}.webp`;

      // Upload original image to CDN
      this.logger.debug(`Uploading original image to CDN: ${originalFileName}`);
      const originalResult = await this.cdnService.uploadFile(
        optimizedBuffer,
        {
          fileName: originalFileName,
          contentType: 'image/webp',
          isPublic: true,
          metadata: {
            userId,
            type: 'product-image',
            originalName: fileName,
          },
        },
      );

      // Generate thumbnail
      this.logger.debug(`Generating thumbnail for ${fileName}`);
      const thumbnailBuffer = await this.generateThumbnail(buffer);

      // Upload thumbnail to CDN
      const thumbnailFileName = `product-${timestamp}-${random}-thumb.webp`;
      this.logger.debug(`Uploading thumbnail to CDN: ${thumbnailFileName}`);
      const thumbnailResult = await this.cdnService.uploadFile(
        thumbnailBuffer,
        {
          fileName: thumbnailFileName,
          contentType: 'image/webp',
          isPublic: true,
          metadata: {
            userId,
            type: 'product-thumbnail',
            originalName: fileName,
          },
        },
      );

      this.logger.log(
        `Product image uploaded successfully: ${originalResult.cdnUrl}`,
      );

      return {
        originalUrl: originalResult.cdnUrl,
        thumbnailUrl: thumbnailResult.cdnUrl,
        width: metadata.width || 0,
        height: metadata.height || 0,
        size: optimizedBuffer.length,
      };
    } catch (error) {
      this.logger.error(`Failed to upload product image: ${error.message}`, error.stack);
      throw new BadRequestException(`Failed to upload image: ${error.message}`);
    }
  }

  /**
   * Generate thumbnail from image buffer
   * Requirements: 5.1 (Generate thumbnails for product images)
   */
  async generateThumbnail(buffer: Buffer): Promise<Buffer> {
    try {
      const thumbnail = await sharp(buffer)
        .resize(this.THUMBNAIL_WIDTH, this.THUMBNAIL_HEIGHT, {
          fit: 'cover',
          position: 'center',
        })
        .webp({ quality: 80 })
        .toBuffer();

      this.logger.debug(
        `Thumbnail generated: ${this.THUMBNAIL_WIDTH}x${this.THUMBNAIL_HEIGHT}, size: ${thumbnail.length} bytes`,
      );

      return thumbnail;
    } catch (error) {
      this.logger.error(`Failed to generate thumbnail: ${error.message}`);
      throw new BadRequestException(`Failed to generate thumbnail: ${error.message}`);
    }
  }

  /**
   * Delete product images from CDN
   */
  async deleteProductImages(imageUrls: string[]): Promise<void> {
    this.logger.log(`Deleting ${imageUrls.length} product images from CDN`);

    for (const url of imageUrls) {
      try {
        // Extract key from CDN URL
        const key = this.extractKeyFromUrl(url);
        if (key) {
          await this.cdnService.deleteFile(key);
          this.logger.debug(`Deleted image from CDN: ${key}`);
        }
      } catch (error) {
        this.logger.error(`Failed to delete image ${url}: ${error.message}`);
        // Continue with other deletions even if one fails
      }
    }
  }

  /**
   * Extract CDN key from full URL
   */
  private extractKeyFromUrl(url: string): string | null {
    try {
      const urlObj = new URL(url);
      // Remove leading slash
      return urlObj.pathname.substring(1);
    } catch (error) {
      this.logger.warn(`Failed to extract key from URL: ${url}`);
      return null;
    }
  }

  /**
   * Validate image file
   */
  validateImageFile(buffer: Buffer, mimeType: string): void {
    // Validate MIME type
    const allowedMimeTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
    ];

    if (!allowedMimeTypes.includes(mimeType)) {
      throw new BadRequestException(
        `Unsupported image type. Allowed types: ${allowedMimeTypes.join(', ')}`,
      );
    }

    // Validate file size
    if (buffer.length > this.MAX_IMAGE_SIZE) {
      throw new BadRequestException(
        `Image size exceeds maximum allowed: ${this.formatBytes(this.MAX_IMAGE_SIZE)}`,
      );
    }

    // Validate it's actually an image by trying to read it
    try {
      sharp(buffer);
    } catch (error) {
      throw new BadRequestException('Invalid image file');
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
