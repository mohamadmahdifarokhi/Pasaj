import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Res,
  BadRequestException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { QrCodeService } from './qr-code.service';

/**
 * Controller exposing QR code generation endpoints.
 *
 * Requirements: 8.1, 8.2, 8.3, 8.9, 8.10
 */
@Controller('qr')
export class QrCodeController {
  constructor(private readonly qrCodeService: QrCodeService) {}

  /**
   * Generate a QR code PNG for any URL.
   * GET /api/qr?url=<encoded-url>&size=<pixels>
   */
  @Get()
  async generateQRCode(
    @Query('url') url: string,
    @Query('size') size: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!url) {
      throw new BadRequestException('پارامتر url الزامی است');
    }

    const pixelSize = size ? parseInt(size, 10) : QrCodeService.DEFAULT_SIZE;
    if (isNaN(pixelSize) || pixelSize <= 0) {
      throw new BadRequestException('مقدار size باید یک عدد صحیح مثبت باشد');
    }

    const result = await this.qrCodeService.generateQRCode(url, { size: pixelSize });

    res
      .status(HttpStatus.OK)
      .set({
        'Content-Type': 'image/png',
        'Content-Length': result.buffer.length.toString(),
        'X-QR-Width': result.width.toString(),
        'X-QR-Height': result.height.toString(),
        'X-Generation-Time-Ms': result.generationTimeMs.toString(),
        'Cache-Control': 'public, max-age=3600',
      })
      .end(result.buffer);
  }

  /**
   * Generate a QR code as SVG (vector, for print materials).
   * GET /api/qr/svg?url=<encoded-url>
   * Requirement 8.10
   */
  @Get('svg')
  async generateSvgQRCode(
    @Query('url') url: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!url) {
      throw new BadRequestException('پارامتر url الزامی است');
    }

    const result = await this.qrCodeService.generateQRCodeSvg(url);

    res
      .status(HttpStatus.OK)
      .set({
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'X-Generation-Time-Ms': result.generationTimeMs.toString(),
        'Cache-Control': 'public, max-age=3600',
      })
      .send(result.svg);
  }

  /**
   * Generate a branded QR code (with store logo) for a URL.
   * POST /api/qr/branded
   * Body: { url: string; logoBase64: string; size?: number }
   * Requirement 8.9
   */
  @Post('branded')
  async generateBrandedQRCode(
    @Body() body: { url: string; logoBase64: string; size?: number },
    @Res() res: Response,
  ): Promise<void> {
    if (!body.url) {
      throw new BadRequestException('پارامتر url الزامی است');
    }
    if (!body.logoBase64) {
      throw new BadRequestException('پارامتر logoBase64 الزامی است');
    }

    let logoBuffer: Buffer;
    try {
      logoBuffer = Buffer.from(body.logoBase64, 'base64');
    } catch {
      throw new BadRequestException('لوگو باید Base64 معتبر باشد');
    }

    const result = await this.qrCodeService.generateBrandedQRCode(
      body.url,
      logoBuffer,
      { size: body.size },
    );

    res
      .status(HttpStatus.OK)
      .set({
        'Content-Type': 'image/png',
        'Content-Length': result.buffer.length.toString(),
        'X-QR-Width': result.width.toString(),
        'X-QR-Height': result.height.toString(),
        'X-Generation-Time-Ms': result.generationTimeMs.toString(),
        'Cache-Control': 'public, max-age=3600',
      })
      .end(result.buffer);
  }

  /**
   * Generate a QR code PNG for a storefront URL.
   * GET /api/qr/storefront?username=<username>&size=<pixels>
   */
  @Get('storefront')
  async generateStorefrontQRCode(
    @Query('username') username: string,
    @Query('size') size: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!username) {
      throw new BadRequestException('پارامتر username الزامی است');
    }

    const pixelSize = size ? parseInt(size, 10) : QrCodeService.DEFAULT_SIZE;
    if (isNaN(pixelSize) || pixelSize <= 0) {
      throw new BadRequestException('مقدار size باید یک عدد صحیح مثبت باشد');
    }

    const result = await this.qrCodeService.generateStorefrontQRCode(username, undefined, {
      size: pixelSize,
    });

    res
      .status(HttpStatus.OK)
      .set({
        'Content-Type': 'image/png',
        'Content-Length': result.buffer.length.toString(),
        'X-QR-Width': result.width.toString(),
        'X-QR-Height': result.height.toString(),
        'X-Generation-Time-Ms': result.generationTimeMs.toString(),
        'Cache-Control': 'public, max-age=3600',
      })
      .end(result.buffer);
  }

  /**
   * Generate a QR code PNG for a product URL.
   * GET /api/qr/product?username=<username>&productId=<id>&size=<pixels>
   */
  @Get('product')
  async generateProductQRCode(
    @Query('username') username: string,
    @Query('productId') productId: string,
    @Query('size') size: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!username) {
      throw new BadRequestException('پارامتر username الزامی است');
    }
    if (!productId) {
      throw new BadRequestException('پارامتر productId الزامی است');
    }

    const pixelSize = size ? parseInt(size, 10) : QrCodeService.DEFAULT_SIZE;
    if (isNaN(pixelSize) || pixelSize <= 0) {
      throw new BadRequestException('مقدار size باید یک عدد صحیح مثبت باشد');
    }

    const result = await this.qrCodeService.generateProductQRCode(
      username,
      productId,
      undefined,
      { size: pixelSize },
    );

    res
      .status(HttpStatus.OK)
      .set({
        'Content-Type': 'image/png',
        'Content-Length': result.buffer.length.toString(),
        'X-QR-Width': result.width.toString(),
        'X-QR-Height': result.height.toString(),
        'X-Generation-Time-Ms': result.generationTimeMs.toString(),
        'Cache-Control': 'public, max-age=3600',
      })
      .end(result.buffer);
  }
}

