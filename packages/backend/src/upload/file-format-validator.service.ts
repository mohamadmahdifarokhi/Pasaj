import { Injectable, BadRequestException, Logger } from '@nestjs/common';

/**
 * File Format Validator Service
 * Validates file formats, MIME types, and file headers for security
 * Requirements: 3.2, 22.1
 */
@Injectable()
export class FileFormatValidatorService {
  private readonly logger = new Logger(FileFormatValidatorService.name);

  // Allowed MIME types and their corresponding file extensions
  private readonly ALLOWED_FORMATS = {
    // Image formats
    'image/jpeg': {
      extensions: ['.jpg', '.jpeg'],
      magicNumbers: [
        [0xFF, 0xD8, 0xFF], // JPEG magic number
      ],
    },
    'image/png': {
      extensions: ['.png'],
      magicNumbers: [
        [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], // PNG magic number
      ],
    },
    // Video formats
    'video/mp4': {
      extensions: ['.mp4'],
      magicNumbers: [
        [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70], // MP4 ftyp box (at offset 4)
        [0x00, 0x00, 0x00, 0x1C, 0x66, 0x74, 0x79, 0x70], // MP4 ftyp box variant
        [0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70], // MP4 ftyp box variant
      ],
    },
    'video/quicktime': {
      extensions: ['.mov'],
      magicNumbers: [
        [0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74], // MOV ftyp box
      ],
    },
    'video/x-m4v': {
      extensions: ['.m4v'],
      magicNumbers: [
        [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70], // M4V (similar to MP4)
      ],
    },
    // HEVC/H.265 video
    'video/hevc': {
      extensions: ['.hevc', '.h265'],
      magicNumbers: [
        [0x00, 0x00, 0x00, 0x01], // HEVC NAL unit start code
      ],
    },
  };

  /**
   * Validate file format based on MIME type, extension, and file header
   * Requirements: 3.2, 22.1
   */
  validateFileFormat(
    fileName: string,
    mimeType: string,
    fileHeader?: Buffer,
  ): { valid: boolean; error?: string } {
    this.logger.debug(`Validating file format: ${fileName}, MIME: ${mimeType}`);

    // Step 1: Validate MIME type is allowed
    if (!this.isAllowedMimeType(mimeType)) {
      const allowedTypes = Object.keys(this.ALLOWED_FORMATS).join(', ');
      return {
        valid: false,
        error: `Invalid MIME type: ${mimeType}. Allowed types: ${allowedTypes}`,
      };
    }

    // Step 2: Validate file extension matches MIME type
    const extensionValidation = this.validateExtension(fileName, mimeType);
    if (!extensionValidation.valid) {
      return extensionValidation;
    }

    // Step 3: Validate file header (magic number) if provided
    if (fileHeader) {
      const headerValidation = this.validateFileHeader(fileHeader, mimeType);
      if (!headerValidation.valid) {
        return headerValidation;
      }
    }

    this.logger.debug(`File format validation passed for: ${fileName}`);
    return { valid: true };
  }

  /**
   * Check if MIME type is in the allowed list
   * Requirements: 3.2
   */
  private isAllowedMimeType(mimeType: string): boolean {
    return mimeType in this.ALLOWED_FORMATS;
  }

  /**
   * Validate that file extension matches the MIME type
   * Requirements: 3.2, 22.1
   */
  private validateExtension(
    fileName: string,
    mimeType: string,
  ): { valid: boolean; error?: string } {
    const format = this.ALLOWED_FORMATS[mimeType];
    if (!format) {
      return {
        valid: false,
        error: `Unknown MIME type: ${mimeType}`,
      };
    }

    // Extract file extension (case-insensitive)
    const fileExtension = this.getFileExtension(fileName);

    // Check if extension matches any of the allowed extensions for this MIME type
    const isValidExtension = format.extensions.some(
      (ext) => ext.toLowerCase() === fileExtension.toLowerCase(),
    );

    if (!isValidExtension) {
      return {
        valid: false,
        error: `File extension '${fileExtension}' does not match MIME type '${mimeType}'. Expected: ${format.extensions.join(', ')}`,
      };
    }

    return { valid: true };
  }

  /**
   * Validate file header (magic number) for security
   * Requirements: 22.1
   */
  private validateFileHeader(
    fileHeader: Buffer,
    mimeType: string,
  ): { valid: boolean; error?: string } {
    const format = this.ALLOWED_FORMATS[mimeType];
    if (!format) {
      return {
        valid: false,
        error: `Unknown MIME type: ${mimeType}`,
      };
    }

    // Check if file header matches any of the magic numbers for this MIME type
    const isValidHeader = format.magicNumbers.some((magicNumber) =>
      this.matchesMagicNumber(fileHeader, magicNumber),
    );

    if (!isValidHeader) {
      this.logger.warn(
        `File header validation failed for MIME type: ${mimeType}. ` +
        `Header: ${fileHeader.slice(0, 16).toString('hex')}`,
      );
      return {
        valid: false,
        error: `File header does not match expected format for MIME type '${mimeType}'. File may be corrupted or misidentified.`,
      };
    }

    return { valid: true };
  }

  /**
   * Check if buffer starts with the given magic number
   */
  private matchesMagicNumber(buffer: Buffer, magicNumber: number[]): boolean {
    if (buffer.length < magicNumber.length) {
      return false;
    }

    // Check if buffer starts with magic number
    for (let i = 0; i < magicNumber.length; i++) {
      if (buffer[i] !== magicNumber[i]) {
        return false;
      }
    }

    return true;
  }

  /**
   * Extract file extension from filename
   */
  private getFileExtension(fileName: string): string {
    const lastDotIndex = fileName.lastIndexOf('.');
    if (lastDotIndex === -1) {
      return '';
    }
    return fileName.substring(lastDotIndex);
  }

  /**
   * Get allowed MIME types
   */
  getAllowedMimeTypes(): string[] {
    return Object.keys(this.ALLOWED_FORMATS);
  }

  /**
   * Get allowed extensions for a MIME type
   */
  getAllowedExtensions(mimeType: string): string[] {
    const format = this.ALLOWED_FORMATS[mimeType];
    return format ? format.extensions : [];
  }

  /**
   * Validate file format and throw exception if invalid
   * Convenience method for use in services
   */
  validateOrThrow(fileName: string, mimeType: string, fileHeader?: Buffer): void {
    const validation = this.validateFileFormat(fileName, mimeType, fileHeader);
    if (!validation.valid) {
      throw new BadRequestException(validation.error);
    }
  }
}
