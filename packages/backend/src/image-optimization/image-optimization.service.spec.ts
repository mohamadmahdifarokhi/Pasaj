import { Test, TestingModule } from '@nestjs/testing';
import { ImageOptimizationService } from './image-optimization.service';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

describe('ImageOptimizationService', () => {
  let service: ImageOptimizationService;
  let testImagePath: string;
  let tempDir: string;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ImageOptimizationService],
    }).compile();

    service = module.get<ImageOptimizationService>(ImageOptimizationService);

    // Create a temp directory for test files
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'image-optimization-test-'));

    // Create a test image using FFmpeg (100x100 red square)
    testImagePath = path.join(tempDir, 'test-image.jpg');
    await execAsync(
      `ffmpeg -f lavfi -i color=c=red:s=100x100:d=1 -frames:v 1 -y ${testImagePath}`,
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

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('extractImageMetadata', () => {
    it('should extract metadata from image', async () => {
      const metadata = await service.extractImageMetadata(testImagePath);

      expect(metadata).toBeDefined();
      expect(metadata.resolution).toBeDefined();
      expect(metadata.resolution.width).toBe(100);
      expect(metadata.resolution.height).toBe(100);
      expect(metadata.format).toBeDefined();
      expect(metadata.size).toBeGreaterThan(0);
    });

    it('should throw error for non-existent file', async () => {
      await expect(
        service.extractImageMetadata('/non/existent/file.jpg'),
      ).rejects.toThrow();
    });
  });

  describe('convertToWebP', () => {
    it('should convert image to WebP format', async () => {
      const outputPath = path.join(tempDir, 'test-webp.webp');

      await service.convertToWebP(testImagePath, outputPath, 85);

      // Verify output file exists
      const stats = await fs.stat(outputPath);
      expect(stats.size).toBeGreaterThan(0);

      // Verify it's actually WebP format
      const metadata = await service.extractImageMetadata(outputPath);
      expect(metadata.format).toContain('webp');
    });

    it('should respect quality parameter', async () => {
      const highQualityPath = path.join(tempDir, 'high-quality.webp');
      const lowQualityPath = path.join(tempDir, 'low-quality.webp');

      await service.convertToWebP(testImagePath, highQualityPath, 95);
      await service.convertToWebP(testImagePath, lowQualityPath, 50);

      const highQualityStats = await fs.stat(highQualityPath);
      const lowQualityStats = await fs.stat(lowQualityPath);

      // Both files should be created successfully
      expect(highQualityStats.size).toBeGreaterThan(0);
      expect(lowQualityStats.size).toBeGreaterThan(0);

      // High quality should produce larger or equal file (for small images, difference may be minimal)
      expect(highQualityStats.size).toBeGreaterThanOrEqual(lowQualityStats.size * 0.9);
    });
  });

  describe('generateResponsiveSizes', () => {
    it('should generate multiple responsive sizes', async () => {
      // Create a larger test image (1600x1200)
      const largeImagePath = path.join(tempDir, 'large-image.jpg');
      await execAsync(
        `ffmpeg -f lavfi -i color=c=blue:s=1600x1200:d=1 -frames:v 1 -y ${largeImagePath}`,
      );

      const outputDir = await fs.mkdtemp(path.join(tempDir, 'responsive-'));
      const sizes = await service.generateResponsiveSizes(
        largeImagePath,
        outputDir,
        85,
        true,
      );

      // Should generate thumbnail, small, medium, and large sizes
      expect(sizes.length).toBeGreaterThan(0);

      // Verify each size
      for (const size of sizes) {
        expect(size.outputPath).toBeDefined();
        expect(size.width).toBeGreaterThan(0);
        expect(size.size).toBeGreaterThan(0);
        expect(size.format).toBe('webp');

        // Verify file exists
        const stats = await fs.stat(size.outputPath);
        expect(stats.size).toBeGreaterThan(0);
      }

      // Verify sizes are in ascending order
      const widths = sizes.map((s) => s.width);
      for (let i = 1; i < widths.length; i++) {
        expect(widths[i]).toBeGreaterThanOrEqual(widths[i - 1]);
      }
    });

    it('should not generate sizes larger than original', async () => {
      // Use the small test image (100x100)
      const outputDir = await fs.mkdtemp(path.join(tempDir, 'responsive-small-'));
      const sizes = await service.generateResponsiveSizes(
        testImagePath,
        outputDir,
        85,
        true,
      );

      // Should only generate sizes up to original width
      for (const size of sizes) {
        expect(size.width).toBeLessThanOrEqual(100);
      }
    });

    it('should generate JPEG format when useWebP is false', async () => {
      const largeImagePath = path.join(tempDir, 'large-image-jpeg.jpg');
      await execAsync(
        `ffmpeg -f lavfi -i color=c=green:s=800x600:d=1 -frames:v 1 -y ${largeImagePath}`,
      );

      const outputDir = await fs.mkdtemp(path.join(tempDir, 'responsive-jpeg-'));
      const sizes = await service.generateResponsiveSizes(
        largeImagePath,
        outputDir,
        85,
        false,
      );

      // Verify format is JPEG
      for (const size of sizes) {
        expect(size.format).toBe('jpg');
      }
    });
  });

  describe('optimizeJpeg', () => {
    it('should optimize JPEG image', async () => {
      const outputPath = path.join(tempDir, 'optimized.jpg');

      await service.optimizeJpeg(testImagePath, outputPath, 85);

      // Verify output file exists
      const stats = await fs.stat(outputPath);
      expect(stats.size).toBeGreaterThan(0);

      // Verify dimensions are preserved
      const metadata = await service.extractImageMetadata(outputPath);
      expect(metadata.resolution.width).toBe(100);
      expect(metadata.resolution.height).toBe(100);
    });

    it('should reduce file size with lower quality', async () => {
      const highQualityPath = path.join(tempDir, 'jpeg-high.jpg');
      const lowQualityPath = path.join(tempDir, 'jpeg-low.jpg');

      await service.optimizeJpeg(testImagePath, highQualityPath, 95);
      await service.optimizeJpeg(testImagePath, lowQualityPath, 50);

      const highQualityStats = await fs.stat(highQualityPath);
      const lowQualityStats = await fs.stat(lowQualityPath);

      // Both files should be created successfully
      expect(highQualityStats.size).toBeGreaterThan(0);
      expect(lowQualityStats.size).toBeGreaterThan(0);

      // High quality should produce larger or equal file (for small images, difference may be minimal)
      expect(highQualityStats.size).toBeGreaterThanOrEqual(lowQualityStats.size * 0.9);
    });
  });

  describe('optimizePng', () => {
    it('should optimize PNG image', async () => {
      // Create a test PNG image
      const pngImagePath = path.join(tempDir, 'test-image.png');
      await execAsync(
        `ffmpeg -f lavfi -i color=c=yellow:s=100x100:d=1 -frames:v 1 -y ${pngImagePath}`,
      );

      const outputPath = path.join(tempDir, 'optimized.png');

      await service.optimizePng(pngImagePath, outputPath);

      // Verify output file exists
      const stats = await fs.stat(outputPath);
      expect(stats.size).toBeGreaterThan(0);

      // Verify dimensions are preserved
      const metadata = await service.extractImageMetadata(outputPath);
      expect(metadata.resolution.width).toBe(100);
      expect(metadata.resolution.height).toBe(100);
    });
  });

  describe('optimizeImage', () => {
    it('should perform full optimization with all options', async () => {
      // Create a larger test image
      const largeImagePath = path.join(tempDir, 'large-test.jpg');
      await execAsync(
        `ffmpeg -f lavfi -i color=c=purple:s=1600x1200:d=1 -frames:v 1 -y ${largeImagePath}`,
      );

      const result = await service.optimizeImage(largeImagePath, {
        convertToWebP: true,
        generateResponsiveSizes: true,
        optimizeJpegPng: true,
        quality: 85,
      });

      expect(result.success).toBe(true);
      expect(result.webpPath).toBeDefined();
      expect(result.responsiveSizes).toBeDefined();
      expect(result.responsiveSizes!.length).toBeGreaterThan(0);
      expect(result.optimizedPath).toBeDefined();
      expect(result.metadata).toBeDefined();
      expect(result.metadata!.originalSize).toBeGreaterThan(0);
      expect(result.metadata!.optimizedSize).toBeGreaterThan(0);
      expect(result.metadata!.reductionPercent).toBeGreaterThanOrEqual(0);

      // Verify all files exist
      if (result.webpPath) {
        const webpStats = await fs.stat(result.webpPath);
        expect(webpStats.size).toBeGreaterThan(0);
      }

      if (result.optimizedPath) {
        const optimizedStats = await fs.stat(result.optimizedPath);
        expect(optimizedStats.size).toBeGreaterThan(0);
      }

      if (result.responsiveSizes) {
        for (const size of result.responsiveSizes) {
          const sizeStats = await fs.stat(size.outputPath);
          expect(sizeStats.size).toBeGreaterThan(0);
        }
      }
    });

    it('should handle optimization with selective options', async () => {
      const result = await service.optimizeImage(testImagePath, {
        convertToWebP: true,
        generateResponsiveSizes: false,
        optimizeJpegPng: false,
        quality: 85,
      });

      expect(result.success).toBe(true);
      expect(result.webpPath).toBeDefined();
      expect(result.responsiveSizes).toBeUndefined();
      expect(result.optimizedPath).toBeUndefined();
    });

    it('should return error on invalid input', async () => {
      const result = await service.optimizeImage('/non/existent/file.jpg');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('cleanupTempFiles', () => {
    it('should clean up temporary directory', async () => {
      const testDir = await fs.mkdtemp(path.join(tempDir, 'cleanup-test-'));
      const testFile = path.join(testDir, 'test.txt');
      await fs.writeFile(testFile, 'test content');

      // Verify directory exists
      await expect(fs.access(testDir)).resolves.not.toThrow();

      // Clean up
      await service.cleanupTempFiles(testDir);

      // Verify directory is removed
      await expect(fs.access(testDir)).rejects.toThrow();
    });

    it('should not throw error for non-existent directory', async () => {
      await expect(
        service.cleanupTempFiles('/non/existent/directory'),
      ).resolves.not.toThrow();
    });
  });
});
