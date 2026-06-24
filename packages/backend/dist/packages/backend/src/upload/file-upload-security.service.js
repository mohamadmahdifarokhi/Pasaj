"use strict";
var FileUploadSecurityService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.FileUploadSecurityService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const path = tslib_1.__importStar(require("path"));
const crypto = tslib_1.__importStar(require("crypto"));
const file_quarantine_service_1 = require("./file-quarantine.service");
const malware_scan_service_1 = require("./malware-scan.service");
const exif_strip_service_1 = require("./exif-strip.service");
async function detectFileType(buffer) {
    try {
        const ft = require('file-type');
        const fn = ft.fileTypeFromBuffer || ft.fromBuffer;
        if (typeof fn === 'function')
            return fn(buffer);
    }
    catch {
    }
    return detectMagicBytes(buffer);
}
function detectMagicBytes(buffer) {
    if (!buffer || buffer.length < 4)
        return undefined;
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
let FileUploadSecurityService = FileUploadSecurityService_1 = class FileUploadSecurityService {
    fileQuarantineService;
    malwareScanService;
    exifStripService;
    logger = new common_1.Logger(FileUploadSecurityService_1.name);
    constructor(fileQuarantineService, malwareScanService, exifStripService) {
        this.fileQuarantineService = fileQuarantineService;
        this.malwareScanService = malwareScanService;
        this.exifStripService = exifStripService;
    }
    MAX_FILENAME_LENGTH = 200;
    FILE_SIZE_LIMITS = {
        free: 500 * 1024 * 1024,
        starter: 2 * 1024 * 1024 * 1024,
        growth: 2 * 1024 * 1024 * 1024,
        pro: 2 * 1024 * 1024 * 1024,
        enterprise: 5 * 1024 * 1024 * 1024,
    };
    ALLOWED_MIME_TYPES = {
        'image/jpeg': ['image/jpeg'],
        'image/png': ['image/png'],
        'video/mp4': ['video/mp4'],
        'video/quicktime': ['video/quicktime'],
        'video/x-m4v': ['video/x-m4v', 'video/mp4'],
        'video/hevc': ['video/hevc', 'video/mp4'],
    };
    async validateMagicBytes(fileBuffer, declaredMimeType) {
        this.logger.debug(`Validating magic bytes for declared MIME type: ${declaredMimeType}`);
        if (!this.ALLOWED_MIME_TYPES[declaredMimeType]) {
            return {
                valid: false,
                error: `MIME type '${declaredMimeType}' is not allowed. Allowed types: ${Object.keys(this.ALLOWED_MIME_TYPES).join(', ')}`,
            };
        }
        const detectedType = await detectFileType(fileBuffer);
        if (!detectedType) {
            this.logger.warn(`Could not detect file type from magic bytes for declared MIME: ${declaredMimeType}`);
            return {
                valid: false,
                error: 'Could not determine file type from file content. File may be corrupted or in an unsupported format.',
            };
        }
        const detectedMimeType = detectedType.mime;
        this.logger.debug(`Detected MIME type from magic bytes: ${detectedMimeType}`);
        const allowedDetectedTypes = this.ALLOWED_MIME_TYPES[declaredMimeType];
        const isMatch = allowedDetectedTypes.includes(detectedMimeType);
        if (!isMatch) {
            this.logger.warn(`MIME type mismatch: declared '${declaredMimeType}', detected '${detectedMimeType}'`);
            return {
                valid: false,
                detectedMimeType,
                error: `File content does not match declared MIME type. Declared: '${declaredMimeType}', Detected: '${detectedMimeType}'. Possible file spoofing attempt.`,
            };
        }
        return { valid: true, detectedMimeType };
    }
    validateFileSize(fileSize, plan) {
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
    sanitizeFilename(originalFilename) {
        if (!originalFilename || typeof originalFilename !== 'string') {
            return 'unnamed_file';
        }
        let sanitized = path.basename(originalFilename);
        sanitized = sanitized.replace(/[\x00-\x1f\x7f]/g, '');
        sanitized = sanitized.replace(/\.\./g, '');
        sanitized = sanitized.replace(/[/\\]/g, '');
        sanitized = sanitized.replace(/[^a-zA-Z0-9\s\-_.،-ۿ\u200c\u200d]/g, '_');
        sanitized = sanitized.replace(/_{2,}/g, '_').replace(/\s{2,}/g, ' ').trim();
        if (!sanitized || sanitized === '.') {
            sanitized = 'unnamed_file';
        }
        if (sanitized.length > this.MAX_FILENAME_LENGTH) {
            const ext = path.extname(sanitized);
            const nameWithoutExt = path.basename(sanitized, ext);
            const maxNameLength = this.MAX_FILENAME_LENGTH - ext.length;
            sanitized = nameWithoutExt.substring(0, maxNameLength) + ext;
        }
        this.logger.debug(`Filename sanitized: '${originalFilename}' -> '${sanitized}'`);
        return sanitized;
    }
    generateStorageFilename(originalFilename, mimeType) {
        const uuid = crypto.randomUUID();
        let ext = path.extname(originalFilename).toLowerCase();
        if (!ext && mimeType) {
            ext = this.getExtensionFromMimeType(mimeType);
        }
        if (ext && !ext.startsWith('.')) {
            ext = '.' + ext;
        }
        const storageFilename = `${uuid}${ext}`;
        this.logger.debug(`Generated storage filename: '${storageFilename}' for original: '${originalFilename}'`);
        return storageFilename;
    }
    getUploadSecurityHeaders() {
        return {
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Content-Security-Policy': "default-src 'none'",
            'Cache-Control': 'no-store, no-cache, must-revalidate',
            'Pragma': 'no-cache',
            'X-Upload-Security': 'validated',
        };
    }
    async validateUploadSecurity(fileBuffer, originalFilename, declaredMimeType, fileSize, plan) {
        const sizeValidation = this.validateFileSize(fileSize, plan);
        if (!sizeValidation.valid) {
            return {
                valid: false,
                sanitizedFilename: '',
                storageFilename: '',
                error: sizeValidation.error,
            };
        }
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
        const sanitizedFilename = this.sanitizeFilename(originalFilename);
        const storageFilename = this.generateStorageFilename(originalFilename, declaredMimeType);
        return {
            valid: true,
            sanitizedFilename,
            storageFilename,
            detectedMimeType: magicBytesValidation.detectedMimeType,
        };
    }
    getMaxFileSizeForPlan(plan) {
        const normalizedPlan = plan.toLowerCase();
        return this.FILE_SIZE_LIMITS[normalizedPlan] ?? this.FILE_SIZE_LIMITS['free'];
    }
    getFileSizeLimits() {
        return { ...this.FILE_SIZE_LIMITS };
    }
    getExtensionFromMimeType(mimeType) {
        const mimeToExt = {
            'image/jpeg': '.jpg',
            'image/png': '.png',
            'video/mp4': '.mp4',
            'video/quicktime': '.mov',
            'video/x-m4v': '.m4v',
            'video/hevc': '.hevc',
        };
        return mimeToExt[mimeType] || '';
    }
    formatBytes(bytes) {
        if (bytes === 0)
            return '0 Bytes';
        if (bytes === Infinity)
            return 'Unlimited';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
    }
    async performFullSecurityScan(fileBuffer, originalFilename, declaredMimeType, fileSize, plan, userId) {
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
        const magicBytesValidation = await this.validateMagicBytes(fileBuffer, declaredMimeType);
        if (!magicBytesValidation.valid) {
            const quarantineRecord = await this.fileQuarantineService.quarantineBuffer(fileBuffer, `MIME type mismatch: declared '${declaredMimeType}', detected '${magicBytesValidation.detectedMimeType}'. Possible file spoofing.`, userId, originalFilename);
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
        const scanResult = await this.malwareScanService.scanBuffer(fileBuffer, originalFilename);
        if (!scanResult.isClean) {
            const quarantineRecord = await this.fileQuarantineService.quarantineBuffer(fileBuffer, `Malware detected: ${scanResult.threatName}`, userId, originalFilename);
            this.logger.warn(`Malware detected and quarantined: '${originalFilename}' | Threat: ${scanResult.threatName} | User: ${userId || 'unknown'}`);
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
        let processedBuffer = fileBuffer;
        let exifStripped = false;
        if (this.exifStripService.supportsExif(declaredMimeType)) {
            const exifResult = await this.exifStripService.stripExif(fileBuffer, declaredMimeType);
            processedBuffer = exifResult.buffer;
            exifStripped = exifResult.stripped;
            if (exifStripped) {
                this.logger.debug(`EXIF stripped from '${originalFilename}': ${exifResult.originalSize} -> ${exifResult.processedSize} bytes`);
            }
        }
        const sanitizedFilename = this.sanitizeFilename(originalFilename);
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
    isFileHashQuarantined(fileBuffer) {
        const hash = this.fileQuarantineService.calculateHash(fileBuffer);
        return this.fileQuarantineService.isHashQuarantined(hash);
    }
};
exports.FileUploadSecurityService = FileUploadSecurityService;
exports.FileUploadSecurityService = FileUploadSecurityService = FileUploadSecurityService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [file_quarantine_service_1.FileQuarantineService,
        malware_scan_service_1.MalwareScanService,
        exif_strip_service_1.ExifStripService])
], FileUploadSecurityService);
//# sourceMappingURL=file-upload-security.service.js.map