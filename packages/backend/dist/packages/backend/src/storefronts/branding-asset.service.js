"use strict";
var BrandingAssetService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BrandingAssetService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const fs = tslib_1.__importStar(require("fs/promises"));
const path = tslib_1.__importStar(require("path"));
const crypto = tslib_1.__importStar(require("crypto"));
const sharp_1 = tslib_1.__importDefault(require("sharp"));
let BrandingAssetService = BrandingAssetService_1 = class BrandingAssetService {
    configService;
    logger = new common_1.Logger(BrandingAssetService_1.name);
    uploadDir;
    publicBase;
    MAX_SIZE = 8 * 1024 * 1024;
    ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon'];
    DIMENSIONS = {
        logo: { width: 512, height: 512, fit: 'contain' },
        cover: { width: 1600, height: 600, fit: 'cover' },
        favicon: { width: 64, height: 64, fit: 'cover' },
    };
    constructor(configService) {
        this.configService = configService;
        this.uploadDir = this.configService.get('UPLOAD_DIR') || process.env.UPLOAD_DIR || '/app/uploads';
        const apiUrl = (this.configService.get('API_URL') || process.env.API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
        this.publicBase = apiUrl;
    }
    async uploadBrandingImage(buffer, mimeType, userId, type) {
        if (!buffer || buffer.length === 0) {
            throw new common_1.BadRequestException('فایلی ارسال نشده است');
        }
        if (buffer.length > this.MAX_SIZE) {
            throw new common_1.BadRequestException('حجم تصویر نباید بیشتر از ۸ مگابایت باشد');
        }
        if (!this.ALLOWED_MIME.includes(mimeType)) {
            throw new common_1.BadRequestException('فرمت تصویر باید JPG، PNG یا WebP باشد');
        }
        const dims = this.DIMENSIONS[type];
        let outputBuffer;
        let ext;
        let contentWidth = dims.width;
        let contentHeight = dims.height;
        try {
            const pipeline = (0, sharp_1.default)(buffer, { animated: false }).rotate();
            const metadata = await pipeline.metadata();
            if (!metadata.format) {
                throw new common_1.BadRequestException('فایل تصویر معتبر نیست');
            }
            if (type === 'favicon') {
                outputBuffer = await pipeline
                    .resize(dims.width, dims.height, { fit: dims.fit, position: 'center' })
                    .png()
                    .toBuffer();
                ext = 'png';
            }
            else {
                outputBuffer = await pipeline
                    .resize(dims.width, dims.height, {
                    fit: dims.fit,
                    position: 'center',
                    background: { r: 0, g: 0, b: 0, alpha: 0 },
                    withoutEnlargement: true,
                })
                    .webp({ quality: 88 })
                    .toBuffer();
                ext = 'webp';
            }
            const outMeta = await (0, sharp_1.default)(outputBuffer).metadata();
            contentWidth = outMeta.width || dims.width;
            contentHeight = outMeta.height || dims.height;
        }
        catch (err) {
            this.logger.error(`Failed to process branding image: ${err.message}`);
            throw new common_1.BadRequestException('پردازش تصویر ناموفق بود. لطفاً یک تصویر معتبر انتخاب کنید.');
        }
        const dir = path.join(this.uploadDir, 'branding', userId);
        await fs.mkdir(dir, { recursive: true });
        const filename = `${type}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
        const filePath = path.join(dir, filename);
        await fs.writeFile(filePath, outputBuffer);
        const url = `${this.publicBase}/api/uploads/branding/${userId}/${filename}`;
        this.logger.log(`Branding ${type} stored for user ${userId}: ${url}`);
        return { url, width: contentWidth, height: contentHeight, size: outputBuffer.length };
    }
};
exports.BrandingAssetService = BrandingAssetService;
exports.BrandingAssetService = BrandingAssetService = BrandingAssetService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], BrandingAssetService);
//# sourceMappingURL=branding-asset.service.js.map