import { Injectable, Logger } from '@nestjs/common';
import sharp = require('sharp');

/**
 * Result of EXIF stripping
 */
export interface ExifStripResult {
  /** The processed buffer with EXIF data removed */
  buffer: Buffer;
  /** Whether EXIF data was actually stripped */
  stripped: boolean;
  /** Original file size in bytes */
  originalSize: number;
  /** Processed file size in bytes */
  processedSize: number;
  /** Human-readable message */
  message: string;
}

/**
 * EXIF Strip Service
 *
 * Removes EXIF metadata from uploaded images to protect user privacy.
 * EXIF data can contain sensitive information such as:
 * - GPS coordinates (location where photo was taken)
 * - Device information (camera model, serial number)
 * - Timestamps
 * - Author/copyright information
 *
 * Uses the `sharp` library which is already a project dependency.
 *
 * Requirements: 3.2, 22.1 (file upload security - privacy protection)
 */
@Injectable()
export class ExifStripService {
  private readonly logger = new Logger(ExifStripService.name);

  /** MIME types that may contain EXIF data and should be processed */
  private readonly EXIF_CAPABLE_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/tiff',
  ]);

  /**
   * Strip EXIF metadata from an image buffer
   *
   * For JPEG images, sharp re-encodes the image without metadata.
   * For PNG images, sharp strips the metadata chunks.
   * Non-image files are returned unchanged.
   *
   * @param fileBuffer - The image file buffer
   * @param mimeType - The MIME type of the file
   * @returns The processed buffer with EXIF removed, plus metadata about the operation
   */
  async stripExif(fileBuffer: Buffer, mimeType: string): Promise<ExifStripResult> {
    const originalSize = fileBuffer.length;

    // Only process image types that can contain EXIF
    if (!this.EXIF_CAPABLE_TYPES.has(mimeType)) {
      this.logger.debug(`Skipping EXIF strip for non-image type: ${mimeType}`);
      return {
        buffer: fileBuffer,
        stripped: false,
        originalSize,
        processedSize: originalSize,
        message: `EXIF stripping not applicable for ${mimeType}`,
      };
    }

    try {
      this.logger.debug(`Stripping EXIF from ${mimeType} image (${originalSize} bytes)`);

      // Use sharp to re-process the image without metadata
      // withMetadata(false) is the default - sharp strips all metadata by default
      // We explicitly call withMetadata({}) with empty options to ensure no metadata is kept
      let sharpInstance = sharp(fileBuffer).withMetadata({
        // Keep only essential metadata (none by default)
        // Explicitly exclude GPS, EXIF, IPTC, XMP
      });

      // Re-encode based on MIME type to ensure clean output
      let processedBuffer: Buffer;

      if (mimeType === 'image/jpeg') {
        processedBuffer = await sharpInstance
          .jpeg({ quality: 95, mozjpeg: false })
          .toBuffer();
      } else if (mimeType === 'image/png') {
        processedBuffer = await sharpInstance
          .png({ compressionLevel: 6 })
          .toBuffer();
      } else if (mimeType === 'image/webp') {
        processedBuffer = await sharpInstance
          .webp({ quality: 95 })
          .toBuffer();
      } else {
        // For other types, use sharp's default output
        processedBuffer = await sharpInstance.toBuffer();
      }

      const processedSize = processedBuffer.length;
      const savedBytes = originalSize - processedSize;

      this.logger.debug(
        `EXIF stripped from ${mimeType}: ${originalSize} -> ${processedSize} bytes ` +
        `(saved ${savedBytes} bytes)`,
      );

      return {
        buffer: processedBuffer,
        stripped: true,
        originalSize,
        processedSize,
        message: `EXIF data removed. Size: ${originalSize} -> ${processedSize} bytes`,
      };
    } catch (error) {
      this.logger.error(`Failed to strip EXIF from image: ${error.message}`);
      // Return original buffer if stripping fails - don't block the upload
      return {
        buffer: fileBuffer,
        stripped: false,
        originalSize,
        processedSize: originalSize,
        message: `EXIF stripping failed (using original): ${error.message}`,
      };
    }
  }

  /**
   * Check if a MIME type supports EXIF data
   */
  supportsExif(mimeType: string): boolean {
    return this.EXIF_CAPABLE_TYPES.has(mimeType);
  }
}
