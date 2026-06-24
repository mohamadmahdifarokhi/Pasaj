import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import * as path from 'path';
import * as crypto from 'crypto';
import { FileQuarantineService } from './file-quarantine.service';
import { MalwareScanService } from './malware-scan.service';
import { ExifStripService } from './exif-strip.service';

// file-type v19 is ESM-only — use a lazy dynamic import at runtime
// so the CommonJS NestJS build doesn't fail at module load time.
type FileTypeResult = { ext: string; mime: string };
async function detectFileType(buffer: Buffer): Promise<FileTypeResult | undefined> {
  try {
    // Try require first (works if pnpm has hoisted the package)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ft = require('file-type');
    const fn = ft.fileTypeFromBuffer || ft.fromBuffer;
    if (typeof fn === 'function') return fn(buffer) as unknown as Promise<FileTypeResult | undefined>;
  } catch {
    // fall through to magic-byte detection
  }
  // Fall back to basic magic-byte detection if require fails (ESM-only env)
  return detectMagicBytes(buffer);
}

/** Minimal magic-byte detector used as fallback */
function detectMagicBytes(buffer: Buffer): FileTypeResult | undefined {
  if (!buffer || buffer.length < 4) return undefined;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)
    return { ext: 'jpg', mime: 'image/jpeg' };
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47)
    return { ext: 'png', mime: 'image/png' };
  if (buffer.length >= 8 && buffer.slice(4, 8).toString('ascii') === 'ftyp') {
    if (buffer.length >= 12 && buffer.slice(8, 12).toString('ascii') === 'qt  ')
      return { ext: 'mov', mime: 'video/quicktime' };
    return { ext: 'mp4', mime: 'video/mp4' };
  }
  if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
      buffer.length >= 12 && buffer.slice(8, 12).toString('ascii') === 'WEBP')
    return { ext: 'webp', mime: 'image/webp' };
  return undefined;
}

/**
 * File Upload Security Service
 * Provides comprehensive security for file uploads:
 * - Magic bytes validation (not just extension/MIME header)
 * - MIME type mismatch detection
 * - File size limits per subscription tier
 * - Filename sanitization
 * - UUID-based storage names
 * - Malware scanning via ClamAV
 * - Quarantine of suspicious files
 * - EXIF data stripping from images
 * Requirements: 3.2, 22.1 (security)
 */
@Injectable()
export class FileUploadSecurityService {
  private readonly logger = new Logger(FileUploadSecurityService.name);

  constructor(
    private readonly fileQuarantineService: FileQuarantineService,
    private readonly malwareScanService: MalwareScanService,
    private readonly exifStripService: ExifStripService,
  ) {}

  /**
   * Maximum filename length after sanitization
   */
  private readonly MAX_FILENAME_LENGTH = 200;

  /**
   * File size limits per subscription tier (in bytes)
   * Requirements: 3.2 - Max file size: 500MB (Free), 2GB (Starter/Growth), 5GB (Enterprise)
   */
  private readonly FILE_SIZE_LIMITS: Record<string, number> = {
    free: 500 * 1024 * 1024,          // 500 MB
    starter: 2 * 1024 * 1024 * 1024,  // 2 GB
    growth: 2 * 1024 * 1024 * 1024,   // 2 GB
    pro: 2 * 1024 * 1024 * 1024,      // 2 GB (legacy alias)
    enterprise: 5 * 1024 * 1024 * 1024, // 5 GB
  };

  /**
   * Allowed MIME types mapped to their expected file-type library results
   * These are the MIME types that file-type library will detect from magic bytes
   */
  private readonly ALLOWED_MIME_TYPES: Record<string, string[]> = {
    'image/jpeg': ['image/jpeg'],
    'image/png': ['image/png'],
    'video/mp4': ['video/mp4'],
    'video/quicktime': ['video/quicktime'],
    'video/x-m4v': ['video/x-m4v', 'video/mp4'],
    'video/hevc': ['video/hevc', 'video/mp4'], // HEVC often detected as mp4 container
  };

  /**
   * Validate file content using magic bytes (file-type library)
   * Rejects files where declared MIME type doesn't match actual file content
   * Requirements: 3.2, 22.1
   */
  async validateMagicBytes(
    fileBuffer: Buffer,
    declaredMimeType: string,
  ): Promise<{ valid: boolean; detectedMimeType?: string; error?: string }> {
    this.logger.debug(`Validating magic bytes for declared MIME type: ${declaredMimeType}`);

    // Check if declared MIME type is allowed at all
    if (!this.ALLOWED_MIME_TYPES[declaredMimeType]) {
      return {
        valid: false,
        error: `MIME type '${declaredMimeType}' is not allowed. Allowed types: ${Object.keys(this.ALLOWED_MIME_TYPES).join(', ')}`,
      };
    }

    // Detect actual file type from magic bytes
    const detectedType = await detectFileType(fileBuffer);

    if (!detectedType) {
      this.logger.warn(
        `Could not detect file type from magic bytes for declared MIME: ${declaredMimeType}`,
      );
      return {
        valid: false,
        error: 'Could not determine file type from file content. File may be corrupted or in an unsupported format.',
      };
    }

    const detectedMimeType = detectedType.mime;
    this.logger.debug(`Detected MIME type from magic bytes: ${detectedMimeType}`);

    // Check if detected MIME type matches any of the allowed types for the declared MIME
    const allowedDetectedTypes = this.ALLOWED_MIME_TYPES[declaredMimeType];
    const isMatch = allowedDetectedTypes.includes(detectedMimeType);

    if (!isMatch) {
      this.logger.warn(
        `MIME type mismatch: declared '${declaredMimeType}', detected '${detectedMimeType}'`,
      );
      return {
        valid: false,
        detectedMimeType,
        error: `File content does not match declared MIME type. Declared: '${declaredMimeType}', Detected: '${detectedMimeType}'. Possible file spoofing attempt.`,
      };
    }

    return { valid: true, detectedMimeType };
  }

  /**
   * Validate file size against subscription tier limits
   * Requirements: 3.2 - File size limits per tier
   */
  validateFileSize(
    fileSize: number,
    plan: string,
  ): { valid: boolean; error?: string; maxSize?: number } {
    const normalizedPlan = plan.toLowerCase();
    const maxSize = this.FILE_SIZE_LIMITS[normalizedPlan] ?? this.FILE_SIZE_LIMITS['free'];

    if (fileSize > maxSize) {
      const maxSizeFormatted = this.formatBytes(maxSize);
      const fileSizeFormatted = this.formatBytes(fileSize);
      return {
        valid: false,
        maxSize,
        error: `File size ${fileSizeFormatted} exceeds the maximum allowed size of ${maxSizeFormatted} for the '${plan}' plan.`,
      };
    }

    return { valid: true, maxSize };
  }

  /**
   * Sanitize filename to prevent path traversal and other attacks
   * - Removes path traversal characters (../, ..\, etc.)
   * - Removes null bytes
   * - Removes control characters
   * - Limits filename length
   * - Preserves file extension
   * Requirements: 22.1 (security)
   */
  sanitizeFilename(originalFilename: string): string {
    if (!originalFilename || typeof originalFilename !== 'string') {
      return 'unnamed_file';
    }

    // Extract just the basename (remove any path components)
    let sanitized = path.basename(originalFilename);

    // Remove null bytes and control characters
    sanitized = sanitized.replace(/[\x00-\x1f\x7f]/g, '');

    // Remove path traversal sequences
    sanitized = sanitized.replace(/\.\./g, '');
    sanitized = sanitized.replace(/[/\\]/g, '');

    // Remove potentially dangerous characters
    // Allow: alphanumeric, spaces, hyphens, underscores, dots, Persian/Arabic chars
    sanitized = sanitized.replace(/[^a-zA-Z0-9\s\-_.،-ۿ\u200c\u200d]/g, '_');

    // Collapse multiple consecutive underscores/spaces
    sanitized = sanitized.replace(/_{2,}/g, '_').replace(/\s{2,}/g, ' ').trim();

    // Ensure filename is not empty after sanitization
    if (!sanitized || sanitized === '.') {
      sanitized = 'unnamed_file';
    }

    // Limit filename length while preserving extension
    if (sanitized.length > this.MAX_FILENAME_LENGTH) {
      const ext = path.extname(sanitized);
      const nameWithoutExt = path.basename(sanitized, ext);
      const maxNameLength = this.MAX_FILENAME_LENGTH - ext.length;
      sanitized = nameWithoutExt.substring(0, maxNameLength) + ext;
    }

    this.logger.debug(`Filename sanitized: '${originalFilename}' -> '${sanitized}'`);
    return sanitized;
  }

  /**
   * Generate a UUID-based storage filename
   * Files are stored with random UUIDs to prevent enumeration and path guessing
   * Requirements: 22.1 (security)
   */
  generateStorageFilename(originalFilename: string, mimeType?: string): string {
    const uuid = crypto.randomUUID();

    // Determine extension from original filename or MIME type
    let ext = path.extname(originalFilename).toLowerCase();

    // If no extension from filename, derive from MIME type
    if (!ext && mimeType) {
      ext = this.getExtensionFromMimeType(mimeType);
    }

    // Ensure extension starts with a dot
    if (ext && !ext.startsWith('.')) {
      ext = '.' + ext;
    }

    const storageFilename = `${uuid}${ext}`;
    this.logger.debug(
      `Generated storage filename: '${storageFilename}' for original: '${originalFilename}'`,
    );
    return storageFilename;
  }

  /**
   * Get security headers for file upload responses
   * Requirements: 22.1 (security headers)
   */
  getUploadSecurityHeaders(): Record<string, string> {
    return {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'none'",
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Pragma': 'no-cache',
      'X-Upload-Security': 'validated',
    };
  }

  /**
   * Perform full security validation on an uploaded file
   * Combines magic bytes check, size check, and filename sanitization
   * Requirements: 3.2, 22.1
   */
  async validateUploadSecurity(
    fileBuffer: Buffer,
    originalFilename: string,
    declaredMimeType: string,
    fileSize: number,
    plan: string,
  ): Promise<{
    valid: boolean;
    sanitizedFilename: string;
    storageFilename: string;
    detectedMimeType?: string;
    error?: string;
  }> {
    // Step 1: Validate file size
    const sizeValidation = this.validateFileSize(fileSize, plan);
    if (!sizeValidation.valid) {
      return {
        valid: false,
        sanitizedFilename: '',
        storageFilename: '',
        error: sizeValidation.error,
      };
    }

    // Step 2: Validate magic bytes (actual file content vs declared MIME type)
    const magicBytesValidation = await this.validateMagicBytes(fileBuffer, declaredMimeType);
    if (!magicBytesValidation.valid) {
      return {
        valid: false,
        sanitizedFilename: '',
        storageFilename: '',
        detectedMimeType: magicBytesValidation.detectedMimeType,
        error: magicBytesValidation.error,
      };
    }

    // Step 3: Sanitize filename
    const sanitizedFilename = this.sanitizeFilename(originalFilename);

    // Step 4: Generate UUID-based storage filename
    const storageFilename = this.generateStorageFilename(originalFilename, declaredMimeType);

    return {
      valid: true,
      sanitizedFilename,
      storageFilename,
      detectedMimeType: magicBytesValidation.detectedMimeType,
    };
  }

  /**
   * Get the maximum file size for a given plan
   */
  getMaxFileSizeForPlan(plan: string): number {
    const normalizedPlan = plan.toLowerCase();
    return this.FILE_SIZE_LIMITS[normalizedPlan] ?? this.FILE_SIZE_LIMITS['free'];
  }

  /**
   * Get all file size limits
   */
  getFileSizeLimits(): Record<string, number> {
    return { ...this.FILE_SIZE_LIMITS };
  }

  /**
   * Derive file extension from MIME type
   */
  private getExtensionFromMimeType(mimeType: string): string {
    const mimeToExt: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'video/mp4': '.mp4',
      'video/quicktime': '.mov',
      'video/x-m4v': '.m4v',
      'video/hevc': '.hevc',
    };
    return mimeToExt[mimeType] || '';
  }

  /**
   * Format bytes to human-readable string
   */
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    if (bytes === Infinity) return 'Unlimited';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Perform full security scan including malware detection and quarantine
   *
   * This is the comprehensive security pipeline:
   * 1. Validate file size against tier limits
   * 2. Validate magic bytes (file content vs declared MIME type)
   * 3. Scan for malware with ClamAV
   * 4. Quarantine suspicious files
   * 5. Strip EXIF data from images
   * 6. Sanitize filename and generate storage name
   *
   * Requirements: 3.2, 22.1
   */
  async performFullSecurityScan(
    fileBuffer: Buffer,
    originalFilename: string,
    declaredMimeType: string,
    fileSize: number,
    plan: string,
    userId?: string,
  ): Promise<{
    valid: boolean;
    processedBuffer: Buffer;
    sanitizedFilename: string;
    storageFilename: string;
    detectedMimeType?: string;
    malwareScanPerformed: boolean;
    exifStripped: boolean;
    error?: string;
    quarantineRecord?: any;
  }> {
    // Step 1: Validate file size
    const sizeValidation = this.validateFileSize(fileSize, plan);
    if (!sizeValidation.valid) {
      return {
        valid: false,
        processedBuffer: fileBuffer,
        sanitizedFilename: '',
        storageFilename: '',
        malwareScanPerformed: false,
        exifStripped: false,
        error: sizeValidation.error,
      };
    }

    // Step 2: Validate magic bytes (actual file content vs declared MIME type)
    const magicBytesValidation = await this.validateMagicBytes(fileBuffer, declaredMimeType);
    if (!magicBytesValidation.valid) {
      // Quarantine files with mismatched MIME types (potential spoofing attempt)
      const quarantineRecord = await this.fileQuarantineService.quarantineBuffer(
        fileBuffer,
        `MIME type mismatch: declared '${declaredMimeType}', detected '${magicBytesValidation.detectedMimeType}'. Possible file spoofing.`,
        userId,
        originalFilename,
      );

      return {
        valid: false,
        processedBuffer: fileBuffer,
        sanitizedFilename: '',
        storageFilename: '',
        detectedMimeType: magicBytesValidation.detectedMimeType,
        malwareScanPerformed: false,
        exifStripped: false,
        error: magicBytesValidation.error,
        quarantineRecord,
      };
    }

    // Step 3: Scan for malware with ClamAV
    const scanResult = await this.malwareScanService.scanBuffer(fileBuffer, originalFilename);

    if (!scanResult.isClean) {
      // Quarantine infected files
      const quarantineRecord = await this.fileQuarantineService.quarantineBuffer(
        fileBuffer,
        `Malware detected: ${scanResult.threatName}`,
        userId,
        originalFilename,
      );

      this.logger.warn(
        `Malware detected and quarantined: '${originalFilename}' | Threat: ${scanResult.threatName} | User: ${userId || 'unknown'}`,
      );

      return {
        valid: false,
        processedBuffer: fileBuffer,
        sanitizedFilename: '',
        storageFilename: '',
        detectedMimeType: magicBytesValidation.detectedMimeType,
        malwareScanPerformed: true,
        exifStripped: false,
        error: `File rejected: ${scanResult.message}`,
        quarantineRecord,
      };
    }

    // Step 4: Strip EXIF data from images (privacy protection)
    let processedBuffer = fileBuffer;
    let exifStripped = false;

    if (this.exifStripService.supportsExif(declaredMimeType)) {
      const exifResult = await this.exifStripService.stripExif(fileBuffer, declaredMimeType);
      processedBuffer = exifResult.buffer;
      exifStripped = exifResult.stripped;

      if (exifStripped) {
        this.logger.debug(
          `EXIF stripped from '${originalFilename}': ${exifResult.originalSize} -> ${exifResult.processedSize} bytes`,
        );
      }
    }

    // Step 5: Sanitize filename
    const sanitizedFilename = this.sanitizeFilename(originalFilename);

    // Step 6: Generate UUID-based storage filename
    const storageFilename = this.generateStorageFilename(originalFilename, declaredMimeType);

    return {
      valid: true,
      processedBuffer,
      sanitizedFilename,
      storageFilename,
      detectedMimeType: magicBytesValidation.detectedMimeType,
      malwareScanPerformed: scanResult.scanPerformed,
      exifStripped,
    };
  }

  /**
   * Check if a file hash has been previously quarantined
   * Prevents re-upload of known malicious files
   * Requirements: 22.1
   */
  isFileHashQuarantined(fileBuffer: Buffer): boolean {
    const hash = this.fileQuarantineService.calculateHash(fileBuffer);
    return this.fileQuarantineService.isHashQuarantined(hash);
  }
}
