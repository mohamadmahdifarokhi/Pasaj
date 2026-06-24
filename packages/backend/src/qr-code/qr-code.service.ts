import { Injectable, BadRequestException, Logger } from '@nestjs/common';

/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
let _qrCode: any = null;
let _sharp: any = null;
function getQRCode(): any {
  if (!_qrCode) { try { _qrCode = require('qrcode'); } catch { _qrCode = null; } }
  return _qrCode;
}
function getSharp(): any {
  if (!_sharp) { try { _sharp = require('sharp'); } catch { _sharp = null; } }
  return _sharp;
}
/* eslint-enable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */

export interface QRCodeOptions {
  /** Width/height in pixels (minimum 300) */
  size?: number;
  /** Error correction level */
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  /** Margin around the QR code in modules */
  margin?: number;
  /** Dark color (default black) */
  color?: {
    dark?: string;
    light?: string;
  };
}

export interface QRCodeResult {
  /** PNG image as a Buffer */
  buffer: Buffer;
  /** Width of the generated image in pixels */
  width: number;
  /** Height of the generated image in pixels */
  height: number;
  /** The URL that was encoded */
  url: string;
  /** Generation time in milliseconds */
  generationTimeMs: number;
}

export interface QRCodeSvgResult {
  /** SVG markup as a string */
  svg: string;
  /** The URL that was encoded */
  url: string;
  /** Generation time in milliseconds */
  generationTimeMs: number;
}

/**
 * Service for generating QR codes for storefront and product URLs.
 * Requirements: 8.1, 8.2, 8.3, 8.9, 8.10
 */
@Injectable()
export class QrCodeService {
  private readonly logger = new Logger(QrCodeService.name);

  /** Minimum allowed QR code size in pixels (requirement 8.2) */
  static readonly MIN_SIZE = 300;

  /** Default QR code size in pixels */
  static readonly DEFAULT_SIZE = 300;

  /** Maximum generation time in milliseconds (requirement 8.3) */
  static readonly MAX_GENERATION_TIME_MS = 3000;

  /**
   * Generate a QR code PNG buffer for the given URL.
   *
   * Requirements:
   *   8.1 – Creates QR codes linking to Storefront_Page or individual products
   *   8.2 – Produces PNG format with minimum 300×300 pixel resolution
   *   8.3 – Generates within 3 seconds
   */
  async generateQRCode(url: string, opts: QRCodeOptions = {}): Promise<QRCodeResult> {
    if (!url || url.trim().length === 0) {
      throw new BadRequestException('آدرس URL نمی‌تواند خالی باشد');
    }

    const size = Math.max(opts.size ?? QrCodeService.DEFAULT_SIZE, QrCodeService.MIN_SIZE);
    const startTime = Date.now();

    try {
      const buffer = await getQRCode().toBuffer(url.trim(), {
        type: 'png',
        width: size,
        errorCorrectionLevel: opts.errorCorrectionLevel ?? 'M',
        margin: opts.margin ?? 2,
        color: {
          dark: opts.color?.dark ?? '#000000',
          light: opts.color?.light ?? '#FFFFFF',
        },
      });

      const generationTimeMs = Date.now() - startTime;

      if (generationTimeMs > QrCodeService.MAX_GENERATION_TIME_MS) {
        this.logger.warn(
          `QR code generation took ${generationTimeMs}ms, exceeding the 3-second limit for URL: ${url}`,
        );
      }

      this.logger.debug(`QR code generated in ${generationTimeMs}ms for URL: ${url}`);

      return { buffer, width: size, height: size, url: url.trim(), generationTimeMs };
    } catch (error: any) {
      this.logger.error(`Failed to generate QR code for URL: ${url}`, error?.stack);
      throw new BadRequestException('خطا در تولید کد QR: ' + (error?.message ?? 'خطای ناشناخته'));
    }
  }

  /**
   * Generate a QR code as SVG for high-resolution/print materials.
   *
   * Requirement 8.10 – Implement SVG QR code export for print materials.
   */
  async generateQRCodeSvg(url: string, opts: QRCodeOptions = {}): Promise<QRCodeSvgResult> {
    if (!url || url.trim().length === 0) {
      throw new BadRequestException('آدرس URL نمی‌تواند خالی باشد');
    }

    const startTime = Date.now();

    try {
      const svg: string = await getQRCode().toString(url.trim(), {
        type: 'svg',
        errorCorrectionLevel: opts.errorCorrectionLevel ?? 'H', // High ECC for print
        margin: opts.margin ?? 4,
        color: {
          dark: opts.color?.dark ?? '#000000',
          light: opts.color?.light ?? '#FFFFFF',
        },
      });

      const generationTimeMs = Date.now() - startTime;
      this.logger.debug(`QR code SVG generated in ${generationTimeMs}ms for URL: ${url}`);

      return { svg, url: url.trim(), generationTimeMs };
    } catch (error: any) {
      this.logger.error(`Failed to generate SVG QR code for URL: ${url}`, error?.stack);
      throw new BadRequestException('خطا در تولید کد QR وکتور: ' + (error?.message ?? 'خطای ناشناخته'));
    }
  }

  /**
   * Generate a QR code with a custom logo/branding embedded in the center.
   *
   * Requirement 8.9 – Embed store logo in center of QR code while maintaining scannability.
   *
   * Uses H (high) error correction level so the QR code remains scannable even
   * with up to 30% of its area obscured by the logo.
   */
  async generateBrandedQRCode(
    url: string,
    logoBuffer: Buffer,
    opts: QRCodeOptions = {},
  ): Promise<QRCodeResult> {
    if (!url || url.trim().length === 0) {
      throw new BadRequestException('آدرس URL نمی‌تواند خالی باشد');
    }
    if (!logoBuffer || logoBuffer.length === 0) {
      throw new BadRequestException('لوگو نمی‌تواند خالی باشد');
    }

    const size = Math.max(opts.size ?? QrCodeService.DEFAULT_SIZE, QrCodeService.MIN_SIZE);
    const startTime = Date.now();

    try {
      // Use H (high) ECC so up to 30% can be covered by the logo
      const qrBuffer = await getQRCode().toBuffer(url.trim(), {
        type: 'png',
        width: size,
        errorCorrectionLevel: 'H',
        margin: opts.margin ?? 2,
        color: {
          dark: opts.color?.dark ?? '#000000',
          light: opts.color?.light ?? '#FFFFFF',
        },
      });

      // Scale logo to ~20% of QR size (safe threshold for H ECC)
      const logoSize = Math.floor(size * 0.2);
      const logoResized = await getSharp()(logoBuffer)
        .resize(logoSize, logoSize, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .png()
        .toBuffer();

      // Composite logo in the center
      const centerOffset = Math.floor((size - logoSize) / 2);
      const branded = await getSharp()(qrBuffer)
        .composite([{ input: logoResized, top: centerOffset, left: centerOffset }])
        .png()
        .toBuffer();

      const generationTimeMs = Date.now() - startTime;
      this.logger.debug(`Branded QR code generated in ${generationTimeMs}ms for URL: ${url}`);

      return { buffer: branded, width: size, height: size, url: url.trim(), generationTimeMs };
    } catch (error: any) {
      this.logger.error(`Failed to generate branded QR code for URL: ${url}`, error?.stack);
      throw new BadRequestException('خطا در تولید کد QR با برند: ' + (error?.message ?? 'خطای ناشناخته'));
    }
  }

  /**
   * Generate a QR code for a storefront URL.
   * Storefront URLs follow the pattern: pasaj.ir/<username>
   *
   * Requirements: 8.1, 8.2, 8.3
   */
  async generateStorefrontQRCode(
    username: string,
    baseUrl = 'https://pasaj.ir',
    opts: QRCodeOptions = {},
  ): Promise<QRCodeResult> {
    if (!username || username.trim().length === 0) {
      throw new BadRequestException('نام کاربری نمی‌تواند خالی باشد');
    }

    const storefrontUrl = `${baseUrl.replace(/\/$/, '')}/${username.trim().toLowerCase()}`;
    return this.generateQRCode(storefrontUrl, opts);
  }

  /**
   * Generate a QR code for a product URL.
   * Product URLs follow the pattern: pasaj.ir/<username>/products/<productId>
   *
   * Requirements: 8.1, 8.2, 8.3
   */
  async generateProductQRCode(
    username: string,
    productId: string,
    baseUrl = 'https://pasaj.ir',
    opts: QRCodeOptions = {},
  ): Promise<QRCodeResult> {
    if (!username || username.trim().length === 0) {
      throw new BadRequestException('نام کاربری نمی‌تواند خالی باشد');
    }
    if (!productId || productId.trim().length === 0) {
      throw new BadRequestException('شناسه محصول نمی‌تواند خالی باشد');
    }

    const productUrl = `${baseUrl.replace(/\/$/, '')}/${username.trim().toLowerCase()}/products/${productId.trim()}`;
    return this.generateQRCode(productUrl, opts);
  }
}
