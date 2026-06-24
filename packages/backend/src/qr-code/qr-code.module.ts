import { Module } from '@nestjs/common';
import { QrCodeController } from './qr-code.controller';
import { QrCodeService } from './qr-code.service';

/**
 * Module providing QR code generation for storefront and product URLs.
 * Requirements: 8.1, 8.2, 8.3
 */
@Module({
  controllers: [QrCodeController],
  providers: [QrCodeService],
  exports: [QrCodeService],
})
export class QrCodeModule {}
