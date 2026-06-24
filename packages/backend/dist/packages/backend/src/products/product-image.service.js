"use strict";
var ProductImageService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductImageService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const cdn_service_1 = require("../cdn/cdn.service");
const sharp_1 = tslib_1.__importDefault(require("sharp"));
const crypto = tslib_1.__importStar(require("crypto"));
let ProductImageService = ProductImageService_1 = class ProductImageService {
    cdnService;
    configService;
    logger = new common_1.Logger(ProductImageService_1.name);
    THUMBNAIL_WIDTH = 300;
    THUMBNAIL_HEIGHT = 300;
    MAX_IMAGE_SIZE = 10 * 1024 * 1024;
    ALLOWED_FORMATS = ['jpeg', 'jpg', 'png', 'webp'];
    constructor(cdnService, configService) {
        this.cdnService = cdnService;
        this.configService = configService;
    }
    async uploadProductImage(buffer, fileName, userId) {
        this.logger.log(`Uploading product image: ${fileName} for user ${userId}`);
        if (buffer.length > this.MAX_IMAGE_SIZE) {
            throw new common_1.BadRequestException(`Image size exceeds maximum allowed: ${this.formatBytes(this.MAX_IMAGE_SIZE)}`);
        }
        let image;
        try {
            image = (0, sharp_1.default)(buffer);
            const metadata = await image.metadata();
            if (!metadata.format || !this.ALLOWED_FORMATS.includes(metadata.format)) {
                throw new common_1.BadRequestException(`Unsupported image format. Allowed formats: ${this.ALLOWED_FORMATS.join(', ')}`);
            }
            this.logger.debug(`Image metadata: ${metadata.width}x${metadata.height}, format: ${metadata.format}, size: ${buffer.length} bytes`);
        }
        catch (error) {
            this.logger.error(`Failed to process image: ${error.message}`);
            throw new common_1.BadRequestException(`Invalid image file: ${error.message}`);
        }
        try {
            const metadata = await image.metadata();
            const optimizedBuffer = await image
                .webp({ quality: 90 })
                .toBuffer();
            const timestamp = Date.now();
            const random = crypto.randomBytes(8).toString('hex');
            const originalFileName = `product-${timestamp}-${random}.webp`;
            this.logger.debug(`Uploading original image to CDN: ${originalFileName}`);
            const originalResult = await this.cdnService.uploadFile(optimizedBuffer, {
                fileName: originalFileName,
                contentType: 'image/webp',
                isPublic: true,
                metadata: {
                    userId,
                    type: 'product-image',
                    originalName: fileName,
                },
            });
            this.logger.debug(`Generating thumbnail for ${fileName}`);
            const thumbnailBuffer = await this.generateThumbnail(buffer);
            const thumbnailFileName = `product-${timestamp}-${random}-thumb.webp`;
            this.logger.debug(`Uploading thumbnail to CDN: ${thumbnailFileName}`);
            const thumbnailResult = await this.cdnService.uploadFile(thumbnailBuffer, {
                fileName: thumbnailFileName,
                contentType: 'image/webp',
                isPublic: true,
                metadata: {
                    userId,
                    type: 'product-thumbnail',
                    originalName: fileName,
                },
            });
            this.logger.log(`Product image uploaded successfully: ${originalResult.cdnUrl}`);
            return {
                originalUrl: originalResult.cdnUrl,
                thumbnailUrl: thumbnailResult.cdnUrl,
                width: metadata.width || 0,
                height: metadata.height || 0,
                size: optimizedBuffer.length,
            };
        }
        catch (error) {
            this.logger.error(`Failed to upload product image: ${error.message}`, error.stack);
            throw new common_1.BadRequestException(`Failed to upload image: ${error.message}`);
        }
    }
    async generateThumbnail(buffer) {
        try {
            const thumbnail = await (0, sharp_1.default)(buffer)
                .resize(this.THUMBNAIL_WIDTH, this.THUMBNAIL_HEIGHT, {
                fit: 'cover',
                position: 'center',
            })
                .webp({ quality: 80 })
                .toBuffer();
            this.logger.debug(`Thumbnail generated: ${this.THUMBNAIL_WIDTH}x${this.THUMBNAIL_HEIGHT}, size: ${thumbnail.length} bytes`);
            return thumbnail;
        }
        catch (error) {
            this.logger.error(`Failed to generate thumbnail: ${error.message}`);
            throw new common_1.BadRequestException(`Failed to generate thumbnail: ${error.message}`);
        }
    }
    async deleteProductImages(imageUrls) {
        this.logger.log(`Deleting ${imageUrls.length} product images from CDN`);
        for (const url of imageUrls) {
            try {
                const key = this.extractKeyFromUrl(url);
                if (key) {
                    await this.cdnService.deleteFile(key);
                    this.logger.debug(`Deleted image from CDN: ${key}`);
                }
            }
            catch (error) {
                this.logger.error(`Failed to delete image ${url}: ${error.message}`);
            }
        }
    }
    extractKeyFromUrl(url) {
        try {
            const urlObj = new URL(url);
            return urlObj.pathname.substring(1);
        }
        catch (error) {
            this.logger.warn(`Failed to extract key from URL: ${url}`);
            return null;
        }
    }
    validateImageFile(buffer, mimeType) {
        const allowedMimeTypes = [
            'image/jpeg',
            'image/jpg',
            'image/png',
            'image/webp',
        ];
        if (!allowedMimeTypes.includes(mimeType)) {
            throw new common_1.BadRequestException(`Unsupported image type. Allowed types: ${allowedMimeTypes.join(', ')}`);
        }
        if (buffer.length > this.MAX_IMAGE_SIZE) {
            throw new common_1.BadRequestException(`Image size exceeds maximum allowed: ${this.formatBytes(this.MAX_IMAGE_SIZE)}`);
        }
        try {
            (0, sharp_1.default)(buffer);
        }
        catch (error) {
            throw new common_1.BadRequestException('Invalid image file');
        }
    }
    formatBytes(bytes) {
        if (bytes === 0)
            return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
    }
};
exports.ProductImageService = ProductImageService;
exports.ProductImageService = ProductImageService = ProductImageService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [cdn_service_1.CDNService,
        config_1.ConfigService])
], ProductImageService);
//# sourceMappingURL=product-image.service.js.map