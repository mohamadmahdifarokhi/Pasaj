import { FileQuarantineService } from './file-quarantine.service';
import { MalwareScanService } from './malware-scan.service';
import { ExifStripService } from './exif-strip.service';
export declare class FileUploadSecurityService {
    private readonly fileQuarantineService;
    private readonly malwareScanService;
    private readonly exifStripService;
    private readonly logger;
    constructor(fileQuarantineService: FileQuarantineService, malwareScanService: MalwareScanService, exifStripService: ExifStripService);
    private readonly MAX_FILENAME_LENGTH;
    private readonly FILE_SIZE_LIMITS;
    private readonly ALLOWED_MIME_TYPES;
    validateMagicBytes(fileBuffer: Buffer, declaredMimeType: string): Promise<{
        valid: boolean;
        detectedMimeType?: string;
        error?: string;
    }>;
    validateFileSize(fileSize: number, plan: string): {
        valid: boolean;
        error?: string;
        maxSize?: number;
    };
    sanitizeFilename(originalFilename: string): string;
    generateStorageFilename(originalFilename: string, mimeType?: string): string;
    getUploadSecurityHeaders(): Record<string, string>;
    validateUploadSecurity(fileBuffer: Buffer, originalFilename: string, declaredMimeType: string, fileSize: number, plan: string): Promise<{
        valid: boolean;
        sanitizedFilename: string;
        storageFilename: string;
        detectedMimeType?: string;
        error?: string;
    }>;
    getMaxFileSizeForPlan(plan: string): number;
    getFileSizeLimits(): Record<string, number>;
    private getExtensionFromMimeType;
    private formatBytes;
    performFullSecurityScan(fileBuffer: Buffer, originalFilename: string, declaredMimeType: string, fileSize: number, plan: string, userId?: string): Promise<{
        valid: boolean;
        processedBuffer: Buffer;
        sanitizedFilename: string;
        storageFilename: string;
        detectedMimeType?: string;
        malwareScanPerformed: boolean;
        exifStripped: boolean;
        error?: string;
        quarantineRecord?: any;
    }>;
    isFileHashQuarantined(fileBuffer: Buffer): boolean;
}
//# sourceMappingURL=file-upload-security.service.d.ts.map