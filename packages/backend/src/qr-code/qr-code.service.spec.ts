import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { QrCodeService } from './qr-code.service';

describe('QrCodeService', () => {
  let service: QrCodeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [QrCodeService],
    }).compile();

    service = module.get<QrCodeService>(QrCodeService);
  });

  describe('generateQRCode', () => {
    it('should generate a PNG buffer for a valid URL', async () => {
      const result = await service.generateQRCode('https://pasaj.ir/testuser');

      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(result.buffer.length).toBeGreaterThan(0);
    });

    it('should produce a PNG (starts with PNG magic bytes)', async () => {
      const result = await service.generateQRCode('https://pasaj.ir/testuser');

      // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
      expect(result.buffer[0]).toBe(0x89);
      expect(result.buffer[1]).toBe(0x50); // 'P'
      expect(result.buffer[2]).toBe(0x4e); // 'N'
      expect(result.buffer[3]).toBe(0x47); // 'G'
    });

    it('should return at least 300x300 resolution by default (requirement 8.2)', async () => {
      const result = await service.generateQRCode('https://pasaj.ir/testuser');

      expect(result.width).toBeGreaterThanOrEqual(300);
      expect(result.height).toBeGreaterThanOrEqual(300);
    });

    it('should enforce minimum 300px even when smaller size is requested (requirement 8.2)', async () => {
      const result = await service.generateQRCode('https://pasaj.ir/testuser', { size: 100 });

      expect(result.width).toBeGreaterThanOrEqual(300);
      expect(result.height).toBeGreaterThanOrEqual(300);
    });

    it('should respect a larger requested size', async () => {
      const result = await service.generateQRCode('https://pasaj.ir/testuser', { size: 500 });

      expect(result.width).toBe(500);
      expect(result.height).toBe(500);
    });

    it('should complete within 3 seconds (requirement 8.3)', async () => {
      const start = Date.now();
      await service.generateQRCode('https://pasaj.ir/testuser');
      const elapsed = Date.now() - start;

      expect(elapsed).toBeLessThan(3000);
    });

    it('should return the encoded URL in the result', async () => {
      const url = 'https://pasaj.ir/testuser';
      const result = await service.generateQRCode(url);

      expect(result.url).toBe(url);
    });

    it('should trim whitespace from the URL', async () => {
      const result = await service.generateQRCode('  https://pasaj.ir/testuser  ');

      expect(result.url).toBe('https://pasaj.ir/testuser');
    });

    it('should throw BadRequestException for empty URL', async () => {
      await expect(service.generateQRCode('')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for whitespace-only URL', async () => {
      await expect(service.generateQRCode('   ')).rejects.toThrow(BadRequestException);
    });

    it('should include generation time in the result', async () => {
      const result = await service.generateQRCode('https://pasaj.ir/testuser');

      expect(result.generationTimeMs).toBeGreaterThanOrEqual(0);
    });
  });

  describe('generateStorefrontQRCode', () => {
    it('should generate a QR code for a storefront URL (requirement 8.1)', async () => {
      const result = await service.generateStorefrontQRCode('mystore');

      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(result.url).toBe('https://pasaj.ir/mystore');
    });

    it('should lowercase the username in the URL', async () => {
      const result = await service.generateStorefrontQRCode('MyStore');

      expect(result.url).toBe('https://pasaj.ir/mystore');
    });

    it('should use a custom base URL when provided', async () => {
      const result = await service.generateStorefrontQRCode('mystore', 'https://example.com');

      expect(result.url).toBe('https://example.com/mystore');
    });

    it('should strip trailing slash from base URL', async () => {
      const result = await service.generateStorefrontQRCode('mystore', 'https://pasaj.ir/');

      expect(result.url).toBe('https://pasaj.ir/mystore');
    });

    it('should produce at least 300x300 PNG (requirement 8.2)', async () => {
      const result = await service.generateStorefrontQRCode('mystore');

      expect(result.width).toBeGreaterThanOrEqual(300);
      expect(result.height).toBeGreaterThanOrEqual(300);
    });

    it('should complete within 3 seconds (requirement 8.3)', async () => {
      const start = Date.now();
      await service.generateStorefrontQRCode('mystore');
      const elapsed = Date.now() - start;

      expect(elapsed).toBeLessThan(3000);
    });

    it('should throw BadRequestException for empty username', async () => {
      await expect(service.generateStorefrontQRCode('')).rejects.toThrow(BadRequestException);
    });
  });

  describe('generateProductQRCode', () => {
    it('should generate a QR code for a product URL (requirement 8.1)', async () => {
      const result = await service.generateProductQRCode('mystore', 'prod123');

      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(result.url).toBe('https://pasaj.ir/mystore/products/prod123');
    });

    it('should lowercase the username in the URL', async () => {
      const result = await service.generateProductQRCode('MyStore', 'prod123');

      expect(result.url).toBe('https://pasaj.ir/mystore/products/prod123');
    });

    it('should produce at least 300x300 PNG (requirement 8.2)', async () => {
      const result = await service.generateProductQRCode('mystore', 'prod123');

      expect(result.width).toBeGreaterThanOrEqual(300);
      expect(result.height).toBeGreaterThanOrEqual(300);
    });

    it('should complete within 3 seconds (requirement 8.3)', async () => {
      const start = Date.now();
      await service.generateProductQRCode('mystore', 'prod123');
      const elapsed = Date.now() - start;

      expect(elapsed).toBeLessThan(3000);
    });

    it('should throw BadRequestException for empty username', async () => {
      await expect(service.generateProductQRCode('', 'prod123')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for empty productId', async () => {
      await expect(service.generateProductQRCode('mystore', '')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('MIN_SIZE constant', () => {
    it('should be 300 (requirement 8.2)', () => {
      expect(QrCodeService.MIN_SIZE).toBe(300);
    });
  });

  describe('MAX_GENERATION_TIME_MS constant', () => {
    it('should be 3000 (requirement 8.3)', () => {
      expect(QrCodeService.MAX_GENERATION_TIME_MS).toBe(3000);
    });
  });
});
