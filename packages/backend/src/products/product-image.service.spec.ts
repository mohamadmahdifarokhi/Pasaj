import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { ProductImageService } from './product-image.service';
import { CDNService } from '../cdn/cdn.service';
import sharp from 'sharp';

describe('ProductImageService', () => {
  let service: ProductImageService;
  let cdnService: CDNService;

  const mockCDNService = {
    uploadFile: jest.fn(),
    deleteFile: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'cdn.arvancloud.publicUrl') {
        return 'https://cdn.pasaj.ir';
      }
      return null;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductImageService,
        {
          provide: CDNService,
          useValue: mockCDNService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<ProductImageService>(ProductImageService);
    cdnService = module.get<CDNService>(CDNService);

    // Reset mocks
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('uploadProductImage', () => {
    it('should upload image and generate thumbnail', async () => {
      // Create a test image buffer (1x1 red pixel PNG)
      const testImageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
        'base64',
      );

      mockCDNService.uploadFile
        .mockResolvedValueOnce({
          url: 'https://cdn.pasaj.ir/product-123-original.webp',
          cdnUrl: 'https://cdn.pasaj.ir/product-123-original.webp',
          key: 'product-123-original.webp',
          size: 1000,
        })
        .mockResolvedValueOnce({
          url: 'https://cdn.pasaj.ir/product-123-thumb.webp',
          cdnUrl: 'https://cdn.pasaj.ir/product-123-thumb.webp',
          key: 'product-123-thumb.webp',
          size: 500,
        });

      const result = await service.uploadProductImage(
        testImageBuffer,
        'test-image.png',
        'user123',
      );

      expect(result).toHaveProperty('originalUrl');
      expect(result).toHaveProperty('thumbnailUrl');
      expect(result).toHaveProperty('width');
      expect(result).toHaveProperty('height');
      expect(result).toHaveProperty('size');
      expect(mockCDNService.uploadFile).toHaveBeenCalledTimes(2);
    });

    it('should reject images larger than 10MB', async () => {
      const largeBuffer = Buffer.alloc(11 * 1024 * 1024); // 11MB

      await expect(
        service.uploadProductImage(largeBuffer, 'large.jpg', 'user123'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject invalid image files', async () => {
      const invalidBuffer = Buffer.from('not an image');

      await expect(
        service.uploadProductImage(invalidBuffer, 'invalid.txt', 'user123'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('generateThumbnail', () => {
    it('should generate thumbnail with correct dimensions', async () => {
      // Create a test image buffer (1x1 red pixel PNG)
      const testImageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
        'base64',
      );

      const thumbnail = await service.generateThumbnail(testImageBuffer);

      expect(thumbnail).toBeInstanceOf(Buffer);
      expect(thumbnail.length).toBeGreaterThan(0);

      // Verify thumbnail dimensions
      const metadata = await sharp(thumbnail).metadata();
      expect(metadata.width).toBe(300);
      expect(metadata.height).toBe(300);
    });

    it('should reject invalid image buffers', async () => {
      const invalidBuffer = Buffer.from('not an image');

      await expect(service.generateThumbnail(invalidBuffer)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('deleteProductImages', () => {
    it('should delete multiple images from CDN', async () => {
      const imageUrls = [
        'https://cdn.pasaj.ir/product-1.webp',
        'https://cdn.pasaj.ir/product-2.webp',
      ];

      mockCDNService.deleteFile.mockResolvedValue(true);

      await service.deleteProductImages(imageUrls);

      expect(mockCDNService.deleteFile).toHaveBeenCalledTimes(2);
      expect(mockCDNService.deleteFile).toHaveBeenCalledWith('product-1.webp');
      expect(mockCDNService.deleteFile).toHaveBeenCalledWith('product-2.webp');
    });

    it('should continue deleting even if one fails', async () => {
      const imageUrls = [
        'https://cdn.pasaj.ir/product-1.webp',
        'https://cdn.pasaj.ir/product-2.webp',
      ];

      mockCDNService.deleteFile
        .mockRejectedValueOnce(new Error('Delete failed'))
        .mockResolvedValueOnce(true);

      await service.deleteProductImages(imageUrls);

      expect(mockCDNService.deleteFile).toHaveBeenCalledTimes(2);
    });
  });

  describe('validateImageFile', () => {
    it('should accept valid image types', () => {
      const testImageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
        'base64',
      );

      expect(() => {
        service.validateImageFile(testImageBuffer, 'image/png');
      }).not.toThrow();

      expect(() => {
        service.validateImageFile(testImageBuffer, 'image/jpeg');
      }).not.toThrow();

      expect(() => {
        service.validateImageFile(testImageBuffer, 'image/webp');
      }).not.toThrow();
    });

    it('should reject unsupported MIME types', () => {
      const testBuffer = Buffer.from('test');

      expect(() => {
        service.validateImageFile(testBuffer, 'application/pdf');
      }).toThrow(BadRequestException);

      expect(() => {
        service.validateImageFile(testBuffer, 'video/mp4');
      }).toThrow(BadRequestException);
    });

    it('should reject files larger than 10MB', () => {
      const largeBuffer = Buffer.alloc(11 * 1024 * 1024); // 11MB

      expect(() => {
        service.validateImageFile(largeBuffer, 'image/jpeg');
      }).toThrow(BadRequestException);
    });
  });
});
