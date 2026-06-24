import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import sharp from 'sharp';

export type BrandingAssetType = 'logo' | 'cover' | 'favicon';

/**
 * BrandingAssetService
 *
 * Handles uploads of storefront branding images (logo, cover, favicon).
 * Images are optimized with sharp and stored on the local uploads volume
 * (served statically at /api/uploads). This works in the local/dev
 * environment where CDN_PROVIDER=local.
 *
 * Requirements: 25.2 (custom logo), 25.8 (custom favicon), cover image.
 */
@Injectable()
export class BrandingAssetService {
  private readonly logger = new Logger(BrandingAssetService.name);
  private readonly uploadDir: string;
  private readonly publicBase: string;
  private readonly MAX_SIZE = 8 * 1024 * 1024; // 8MB
  private readonly ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon'];

  // Output dimensions per asset type
  private readonly DIMENSIONS: Record<BrandingAssetType, { width: number; height: number; fit: 'cover' | 'contain' }> = {
    logo: { width: 512, height: 512, fit: 'contain' },
    cover: { width: 1600, height: 600, fit: 'cover' },
    favicon: { width: 64, height: 64, fit: 'cover' },
  };

  constructor(private readonly configService: ConfigService) {
    this.uploadDir = this.configService.get<string>('UPLOAD_DIR') || process.env.UPLOAD_DIR || '/app/uploads';
    // API base without trailing /api — static files are served at /api/uploads
    const apiUrl = (this.configService.get<string>('API_URL') || process.env.API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
    this.publicBase = apiUrl;
  }

  /**
   * Validate, optimize, and store a branding image.
   * Returns the public URL of the stored asset.
   */
  async uploadBrandingImage(
    buffer: Buffer,
    mimeType: string,
    userId: string,
    type: BrandingAssetType,
  ): Promise<{ url: string; width: number; height: number; size: number }> {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('فایلی ارسال نشده است');
    }
    if (buffer.length > this.MAX_SIZE) {
      throw new BadRequestException('حجم تصویر نباید بیشتر از ۸ مگابایت باشد');
    }
    if (!this.ALLOWED_MIME.includes(mimeType)) {
      throw new BadRequestException('فرمت تصویر باید JPG، PNG یا WebP باشد');
    }

    const dims = this.DIMENSIONS[type];

    let outputBuffer: Buffer;
    let ext: string;
    let contentWidth = dims.width;
    let contentHeight = dims.height;

    try {
      const pipeline = sharp(buffer, { animated: false }).rotate();
      const metadata = await pipeline.metadata();
      if (!metadata.format) {
        throw new BadRequestException('فایل تصویر معتبر نیست');
      }

      // Favicons stay PNG; logo/cover convert to WebP for size.
      if (type === 'favicon') {
        outputBuffer = await pipeline
          .resize(dims.width, dims.height, { fit: dims.fit, position: 'center' })
          .png()
          .toBuffer();
        ext = 'png';
      } else {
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

      const outMeta = await sharp(outputBuffer).metadata();
      contentWidth = outMeta.width || dims.width;
      contentHeight = outMeta.height || dims.height;
    } catch (err: any) {
      this.logger.error(`Failed to process branding image: ${err.message}`);
      throw new BadRequestException('پردازش تصویر ناموفق بود. لطفاً یک تصویر معتبر انتخاب کنید.');
    }

    // Store under uploads/branding/<userId>/<type>-<timestamp>-<rand>.<ext>
    const dir = path.join(this.uploadDir, 'branding', userId);
    await fs.mkdir(dir, { recursive: true });

    const filename = `${type}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const filePath = path.join(dir, filename);
    await fs.writeFile(filePath, outputBuffer);

    const url = `${this.publicBase}/api/uploads/branding/${userId}/${filename}`;
    this.logger.log(`Branding ${type} stored for user ${userId}: ${url}`);

    return { url, width: contentWidth, height: contentHeight, size: outputBuffer.length };
  }
}
