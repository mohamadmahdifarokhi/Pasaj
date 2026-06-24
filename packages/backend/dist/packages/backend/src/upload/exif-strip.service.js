"use strict";
var ExifStripService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExifStripService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const sharp = require("sharp");
let ExifStripService = ExifStripService_1 = class ExifStripService {
    logger = new common_1.Logger(ExifStripService_1.name);
    EXIF_CAPABLE_TYPES = new Set([
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/tiff',
    ]);
    async stripExif(fileBuffer, mimeType) {
        const originalSize = fileBuffer.length;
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
            let sharpInstance = sharp(fileBuffer).withMetadata({});
            let processedBuffer;
            if (mimeType === 'image/jpeg') {
                processedBuffer = await sharpInstance
                    .jpeg({ quality: 95, mozjpeg: false })
                    .toBuffer();
            }
            else if (mimeType === 'image/png') {
                processedBuffer = await sharpInstance
                    .png({ compressionLevel: 6 })
                    .toBuffer();
            }
            else if (mimeType === 'image/webp') {
                processedBuffer = await sharpInstance
                    .webp({ quality: 95 })
                    .toBuffer();
            }
            else {
                processedBuffer = await sharpInstance.toBuffer();
            }
            const processedSize = processedBuffer.length;
            const savedBytes = originalSize - processedSize;
            this.logger.debug(`EXIF stripped from ${mimeType}: ${originalSize} -> ${processedSize} bytes ` +
                `(saved ${savedBytes} bytes)`);
            return {
                buffer: processedBuffer,
                stripped: true,
                originalSize,
                processedSize,
                message: `EXIF data removed. Size: ${originalSize} -> ${processedSize} bytes`,
            };
        }
        catch (error) {
            this.logger.error(`Failed to strip EXIF from image: ${error.message}`);
            return {
                buffer: fileBuffer,
                stripped: false,
                originalSize,
                processedSize: originalSize,
                message: `EXIF stripping failed (using original): ${error.message}`,
            };
        }
    }
    supportsExif(mimeType) {
        return this.EXIF_CAPABLE_TYPES.has(mimeType);
    }
};
exports.ExifStripService = ExifStripService;
exports.ExifStripService = ExifStripService = ExifStripService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)()
], ExifStripService);
//# sourceMappingURL=exif-strip.service.js.map