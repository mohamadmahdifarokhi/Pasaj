"use strict";
var FileFormatValidatorService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.FileFormatValidatorService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
let FileFormatValidatorService = FileFormatValidatorService_1 = class FileFormatValidatorService {
    logger = new common_1.Logger(FileFormatValidatorService_1.name);
    ALLOWED_FORMATS = {
        'image/jpeg': {
            extensions: ['.jpg', '.jpeg'],
            magicNumbers: [
                [0xFF, 0xD8, 0xFF],
            ],
        },
        'image/png': {
            extensions: ['.png'],
            magicNumbers: [
                [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A],
            ],
        },
        'video/mp4': {
            extensions: ['.mp4'],
            magicNumbers: [
                [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70],
                [0x00, 0x00, 0x00, 0x1C, 0x66, 0x74, 0x79, 0x70],
                [0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70],
            ],
        },
        'video/quicktime': {
            extensions: ['.mov'],
            magicNumbers: [
                [0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74],
            ],
        },
        'video/x-m4v': {
            extensions: ['.m4v'],
            magicNumbers: [
                [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70],
            ],
        },
        'video/hevc': {
            extensions: ['.hevc', '.h265'],
            magicNumbers: [
                [0x00, 0x00, 0x00, 0x01],
            ],
        },
    };
    validateFileFormat(fileName, mimeType, fileHeader) {
        this.logger.debug(`Validating file format: ${fileName}, MIME: ${mimeType}`);
        if (!this.isAllowedMimeType(mimeType)) {
            const allowedTypes = Object.keys(this.ALLOWED_FORMATS).join(', ');
            return {
                valid: false,
                error: `Invalid MIME type: ${mimeType}. Allowed types: ${allowedTypes}`,
            };
        }
        const extensionValidation = this.validateExtension(fileName, mimeType);
        if (!extensionValidation.valid) {
            return extensionValidation;
        }
        if (fileHeader) {
            const headerValidation = this.validateFileHeader(fileHeader, mimeType);
            if (!headerValidation.valid) {
                return headerValidation;
            }
        }
        this.logger.debug(`File format validation passed for: ${fileName}`);
        return { valid: true };
    }
    isAllowedMimeType(mimeType) {
        return mimeType in this.ALLOWED_FORMATS;
    }
    validateExtension(fileName, mimeType) {
        const format = this.ALLOWED_FORMATS[mimeType];
        if (!format) {
            return {
                valid: false,
                error: `Unknown MIME type: ${mimeType}`,
            };
        }
        const fileExtension = this.getFileExtension(fileName);
        const isValidExtension = format.extensions.some((ext) => ext.toLowerCase() === fileExtension.toLowerCase());
        if (!isValidExtension) {
            return {
                valid: false,
                error: `File extension '${fileExtension}' does not match MIME type '${mimeType}'. Expected: ${format.extensions.join(', ')}`,
            };
        }
        return { valid: true };
    }
    validateFileHeader(fileHeader, mimeType) {
        const format = this.ALLOWED_FORMATS[mimeType];
        if (!format) {
            return {
                valid: false,
                error: `Unknown MIME type: ${mimeType}`,
            };
        }
        const isValidHeader = format.magicNumbers.some((magicNumber) => this.matchesMagicNumber(fileHeader, magicNumber));
        if (!isValidHeader) {
            this.logger.warn(`File header validation failed for MIME type: ${mimeType}. ` +
                `Header: ${fileHeader.slice(0, 16).toString('hex')}`);
            return {
                valid: false,
                error: `File header does not match expected format for MIME type '${mimeType}'. File may be corrupted or misidentified.`,
            };
        }
        return { valid: true };
    }
    matchesMagicNumber(buffer, magicNumber) {
        if (buffer.length < magicNumber.length) {
            return false;
        }
        for (let i = 0; i < magicNumber.length; i++) {
            if (buffer[i] !== magicNumber[i]) {
                return false;
            }
        }
        return true;
    }
    getFileExtension(fileName) {
        const lastDotIndex = fileName.lastIndexOf('.');
        if (lastDotIndex === -1) {
            return '';
        }
        return fileName.substring(lastDotIndex);
    }
    getAllowedMimeTypes() {
        return Object.keys(this.ALLOWED_FORMATS);
    }
    getAllowedExtensions(mimeType) {
        const format = this.ALLOWED_FORMATS[mimeType];
        return format ? format.extensions : [];
    }
    validateOrThrow(fileName, mimeType, fileHeader) {
        const validation = this.validateFileFormat(fileName, mimeType, fileHeader);
        if (!validation.valid) {
            throw new common_1.BadRequestException(validation.error);
        }
    }
};
exports.FileFormatValidatorService = FileFormatValidatorService;
exports.FileFormatValidatorService = FileFormatValidatorService = FileFormatValidatorService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)()
], FileFormatValidatorService);
//# sourceMappingURL=file-format-validator.service.js.map