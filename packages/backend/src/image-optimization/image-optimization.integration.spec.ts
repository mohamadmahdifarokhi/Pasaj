import { Test, TestingModule } from '@nestjs/testing';
import { ImageOptimizationService } from './image-optimization.service';
import { WatermarkService } from '../watermark/watermark.service';
import { CDNService } from '../cdn/cdn.service';
import { getModelToken } from '@nestjs/mongoose';
import { User } from '../schemas/user.schema';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

describe('ImageOptimizationService Integration', () => {
  let imageOptimizationService: ImageOptimizationService;
  let watermarkService: WatermarkService;
  let cdnService: CDNService;
  let testImagePath: string;
  let tempDir: string;

  // Mock user model
  const mockUserModel = {
    findById: jest.fn().mockReturnValue({
      exec: jest.fn(),
    }),
  };

  // Mock CDN service
  const mockCDNService = {
    uploadFile: jest.fn().mockResolvedValue({
      url: 'https://cdn.example.com/test-image.webp',
      cdnUrl: 'https://cdn.example.com/test-image.webp',
    }),
  };

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImageOptimizationService,
        WatermarkService,
        {
          provide: CDNService,
          useValue: mockCDNService,
        },
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
      ],
    }).compile();

    imageOptimizationService = module.get<ImageOptimizationService>(ImageOptimizationService);
    watermarkService = module.get<WatermarkService>(WatermarkService);
    cdnService = module.get<CDNService>(CDNService);

    // Create a temp directory for test files
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'image-optimization-integration-'));

    // Create a test image using FFmpeg (800x600 colorful image)
    testImagePath = path.join(tempDir, 'test-image.jpg');
    await execAsync(
      `ffmpeg -f lavfi -i color=c=blue:s=800x600:d=1 -frames:v 1 -y ${testImagePath}`,
    );
  });

  afterAll(async () => {
    // Clean up test files
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      console.warn('Failed to clean up test directory:', error);
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Full Image Processing Pipeline', () => {
    it('should optimize image and apply watermark for Free tier users', async () => {
      // Mock user on Free tier
      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'user123',
          subscription: {
            plan: 'free',
          },
        }),
      });

      // Step 1: Optimize image
      const optimizationResult = await imageOptimizationService.optimizeImage(testImagePath, {
        convertToWebP: true,
        generateResponsiveSizes: true,
        optimizeJpegPng: true,
        quality: 85,
      });

      expect(optimizationResult.success).toBe(true);
      expect(optimizationResult.webpPath).toBeDefined();
      expect(optimizationResult.responsiveSizes).toBeDefined();
      expect(optimizationResult.responsiveSizes!.length).toBeGreaterThan(0);

      // Step 2: Check if watermark should be applied
      const shouldWatermark = await watermarkService.shouldApplyWatermark('user123');
      expect(shouldWatermark).toBe(true);

      // Step 3: Apply watermark to optimized image
      if (optimizationResult.webpPath && shouldWatermark) {
        const watermarkedPath = path.join(tempDir, 'watermarked.webp');

        await watermarkService.applyWatermarkToImage(
          optimizationResult.webpPath,
          watermarkedPath,
          { position: 'bottom-right', padding: 20, opacity: 0.7 },
        );

        // Verify watermarked file exists
        const watermarkedStats = await fs.stat(watermarkedPath);
        expect(watermarkedStats.size).toBeGreaterThan(0);
      }
    });

    it('should optimize image without watermark for paid tier users', async () => {
      // Mock user on Pro tier
      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'user456',
          subscription: {
            plan: 'pro',
          },
        }),
      });

      // Step 1: Optimize image
      const optimizationResult = await imageOptimizationService.optimizeImage(testImagePath, {
        convertToWebP: true,
        generateResponsiveSizes: true,
        optimizeJpegPng: true,
        quality: 85,
      });

      expect(optimizationResult.success).toBe(true);

      // Step 2: Check if watermark should be applied
      const shouldWatermark = await watermarkService.shouldApplyWatermark('user456');
      expect(shouldWatermark).toBe(false);

      // Watermark should not be applied for paid tier
    });

    it('should upload optimized images to CDN', async () => {
      // Optimize image
      const optimizationResult = await imageOptimizationService.optimizeImage(testImagePath, {
        convertToWebP: true,
        generateResponsiveSizes: true,
        optimizeJpegPng: false,
        quality: 85,
      });

      expect(optimizationResult.success).toBe(true);
      expect(optimizationResult.webpPath).toBeDefined();
      expect(optimizationResult.responsiveSizes).toBeDefined();

      // Upload WebP version to CDN
      if (optimizationResult.webpPath) {
        const webpBuffer = await fs.readFile(optimizationResult.webpPath);
        const uploadResult = await cdnService.uploadFile(webpBuffer, {
          fileName: 'images/user123/content456/optimized.webp',
          contentType: 'image/webp',
          isPublic: true,
        });

        expect(uploadResult.url).toBeDefined();
        expect(uploadResult.cdnUrl).toBeDefined();
        expect(mockCDNService.uploadFile).toHaveBeenCalledWith(
          webpBuffer,
          expect.objectContaining({
            fileName: 'images/user123/content456/optimized.webp',
            contentType: 'image/webp',
            isPublic: true,
          }),
        );
      }

      // Upload responsive sizes to CDN
      if (optimizationResult.responsiveSizes) {
        for (const size of optimizationResult.responsiveSizes) {
          const sizeBuffer = await fs.readFile(size.outputPath);
          await cdnService.uploadFile(sizeBuffer, {
            fileName: `images/user123/content456/${size.name}.${size.format}`,
            contentType: `image/${size.format}`,
            isPublic: true,
          });
        }

        // Verify all sizes were uploaded
        expect(mockCDNService.uploadFile).toHaveBeenCalledTimes(
          1 + optimizationResult.responsiveSizes.length,
        );
      }
    });

    it('should handle complete workflow: optimize -> watermark -> upload', async () => {
      // Mock user on Free tier
      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'user789',
          subscription: {
            plan: 'free',
          },
        }),
      });

      // Step 1: Optimize image
      const optimizationResult = await imageOptimizationService.optimizeImage(testImagePath, {
        convertToWebP: true,
        generateResponsiveSizes: true,
        optimizeJpegPng: true,
        quality: 85,
      });

      expect(optimizationResult.success).toBe(true);
      expect(optimizationResult.webpPath).toBeDefined();
      expect(optimizationResult.responsiveSizes).toBeDefined();

      // Step 2: Apply watermark to all variants
      const shouldWatermark = await watermarkService.shouldApplyWatermark('user789');
      expect(shouldWatermark).toBe(true);

      const watermarkedPaths: string[] = [];

      // Watermark WebP version
      if (optimizationResult.webpPath && shouldWatermark) {
        const watermarkedPath = path.join(tempDir, 'watermarked-main.webp');
        await watermarkService.applyWatermarkToImage(
          optimizationResult.webpPath,
          watermarkedPath,
        );
        watermarkedPaths.push(watermarkedPath);
      }

      // Watermark responsive sizes
      if (optimizationResult.responsiveSizes && shouldWatermark) {
        for (const size of optimizationResult.responsiveSizes) {
          const watermarkedPath = path.join(tempDir, `watermarked-${size.name}.${size.format}`);
          await watermarkService.applyWatermarkToImage(size.outputPath, watermarkedPath);
          watermarkedPaths.push(watermarkedPath);
        }
      }

      // Verify all watermarked files exist
      for (const watermarkedPath of watermarkedPaths) {
        const stats = await fs.stat(watermarkedPath);
        expect(stats.size).toBeGreaterThan(0);
      }

      // Step 3: Upload all watermarked files to CDN
      for (const watermarkedPath of watermarkedPaths) {
        const buffer = await fs.readFile(watermarkedPath);
        const fileName = path.basename(watermarkedPath);
        await cdnService.uploadFile(buffer, {
          fileName: `images/user789/content999/${fileName}`,
          contentType: fileName.endsWith('.webp') ? 'image/webp' : 'image/jpeg',
          isPublic: true,
        });
      }

      // Verify all files were uploaded
      expect(mockCDNService.uploadFile).toHaveBeenCalledTimes(watermarkedPaths.length);
    });
  });

  describe('Image Format Handling', () => {
    it('should handle JPEG images', async () => {
      const result = await imageOptimizationService.optimizeImage(testImagePath, {
        convertToWebP: true,
        generateResponsiveSizes: false,
        optimizeJpegPng: true,
        quality: 85,
      });

      expect(result.success).toBe(true);
      expect(result.webpPath).toBeDefined();
      expect(result.optimizedPath).toBeDefined();
    });

    it('should handle PNG images', async () => {
      // Create a PNG test image
      const pngImagePath = path.join(tempDir, 'test-image.png');
      await execAsync(
        `ffmpeg -f lavfi -i color=c=green:s=800x600:d=1 -frames:v 1 -y ${pngImagePath}`,
      );

      const result = await imageOptimizationService.optimizeImage(pngImagePath, {
        convertToWebP: true,
        generateResponsiveSizes: false,
        optimizeJpegPng: true,
        quality: 85,
      });

      expect(result.success).toBe(true);
      expect(result.webpPath).toBeDefined();
      expect(result.optimizedPath).toBeDefined();
    });
  });

  describe('Error Handling', () => {
    it('should handle optimization errors gracefully', async () => {
      const result = await imageOptimizationService.optimizeImage('/non/existent/file.jpg');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle watermark errors gracefully', async () => {
      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'user999',
          subscription: {
            plan: 'free',
          },
        }),
      });

      // Try to watermark non-existent file
      await expect(
        watermarkService.applyWatermarkToImage(
          '/non/existent/file.jpg',
          path.join(tempDir, 'output.jpg'),
        ),
      ).rejects.toThrow();
    });
  });
});
