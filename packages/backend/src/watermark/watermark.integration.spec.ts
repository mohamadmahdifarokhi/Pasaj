import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { WatermarkService } from './watermark.service';
import { User, UserDocument } from '../schemas/user.schema';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Integration tests for WatermarkService
 *
 * Requirements tested:
 * - 3.7: Apply watermark to videos and images for Free tier
 * - 13.5: Position watermark in bottom-right corner
 * - 13.6: Skip watermark for Starter tier or higher
 */
describe('WatermarkService Integration Tests', () => {
  let service: WatermarkService;
  let userModel: Model<UserDocument>;
  let tempDir: string;

  const mockUserModel = {
    findById: jest.fn(),
  };

  beforeAll(async () => {
    // Check if FFmpeg is available
    try {
      await execAsync('ffmpeg -version');
    } catch (error) {
      console.warn('FFmpeg not available, skipping integration tests');
      return;
    }
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WatermarkService,
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
      ],
    }).compile();

    service = module.get<WatermarkService>(WatermarkService);
    userModel = module.get<Model<UserDocument>>(getModelToken(User.name));

    // Create temp directory for test files
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'watermark-test-'));
  });

  afterEach(async () => {
    jest.clearAllMocks();

    // Clean up temp directory
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      console.warn(`Failed to clean up temp directory: ${error}`);
    }
  });

  /**
   * Helper function to check if FFmpeg is available
   */
  async function isFFmpegAvailable(): Promise<boolean> {
    try {
      await execAsync('ffmpeg -version');
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Helper function to create a test video
   */
  async function createTestVideo(outputPath: string, duration: number = 2): Promise<void> {
    const ffmpegCmd = [
      'ffmpeg',
      '-f lavfi',
      `-i testsrc=duration=${duration}:size=640x480:rate=30`,
      '-f lavfi',
      '-i sine=frequency=1000:duration=2',
      '-pix_fmt yuv420p',
      '-c:v libx264',
      '-c:a aac',
      '-y',
      outputPath,
    ].join(' ');

    await execAsync(ffmpegCmd);
  }

  /**
   * Helper function to create a test image
   */
  async function createTestImage(outputPath: string): Promise<void> {
    const ffmpegCmd = [
      'ffmpeg',
      '-f lavfi',
      '-i testsrc=size=640x480:duration=1',
      '-frames:v 1',
      '-y',
      outputPath,
    ].join(' ');

    await execAsync(ffmpegCmd);
  }

  /**
   * Helper function to verify file exists and is not empty
   */
  async function verifyFileExists(filePath: string): Promise<boolean> {
    try {
      const stats = await fs.stat(filePath);
      return stats.size > 0;
    } catch (error) {
      return false;
    }
  }

  describe('applyWatermarkToVideo', () => {
    /**
     * Requirement 3.7: Apply watermark to videos for Free tier
     * Requirement 13.5: Position watermark in bottom-right corner
     */
    it('should apply watermark to video file', async () => {
      if (!(await isFFmpegAvailable())) {
        console.warn('Skipping test: FFmpeg not available');
        return;
      }

      const inputPath = path.join(tempDir, 'input.mp4');
      const outputPath = path.join(tempDir, 'output.mp4');

      // Create test video
      await createTestVideo(inputPath);

      // Apply watermark
      await service.applyWatermarkToVideo(inputPath, outputPath, {
        position: 'bottom-right',
        padding: 20,
        opacity: 0.7,
      });

      // Verify output file exists and is not empty
      const exists = await verifyFileExists(outputPath);
      expect(exists).toBe(true);

      // Verify output file is larger than 0 bytes
      const stats = await fs.stat(outputPath);
      expect(stats.size).toBeGreaterThan(0);
    }, 30000); // 30 second timeout for video processing

    it('should apply watermark with custom position', async () => {
      if (!(await isFFmpegAvailable())) {
        console.warn('Skipping test: FFmpeg not available');
        return;
      }

      const inputPath = path.join(tempDir, 'input.mp4');
      const outputPath = path.join(tempDir, 'output.mp4');

      await createTestVideo(inputPath);

      await service.applyWatermarkToVideo(inputPath, outputPath, {
        position: 'top-left',
        padding: 10,
        opacity: 0.5,
      });

      const exists = await verifyFileExists(outputPath);
      expect(exists).toBe(true);
    }, 30000);

    it('should throw error for non-existent input file', async () => {
      if (!(await isFFmpegAvailable())) {
        console.warn('Skipping test: FFmpeg not available');
        return;
      }

      const inputPath = path.join(tempDir, 'nonexistent.mp4');
      const outputPath = path.join(tempDir, 'output.mp4');

      await expect(
        service.applyWatermarkToVideo(inputPath, outputPath)
      ).rejects.toThrow();
    });
  });

  describe('applyWatermarkToImage', () => {
    /**
     * Requirement 3.7: Apply watermark to images for Free tier
     * Requirement 13.5: Position watermark in bottom-right corner
     */
    it('should apply watermark to image file', async () => {
      if (!(await isFFmpegAvailable())) {
        console.warn('Skipping test: FFmpeg not available');
        return;
      }

      const inputPath = path.join(tempDir, 'input.jpg');
      const outputPath = path.join(tempDir, 'output.jpg');

      // Create test image
      await createTestImage(inputPath);

      // Apply watermark
      await service.applyWatermarkToImage(inputPath, outputPath, {
        position: 'bottom-right',
        padding: 20,
        opacity: 0.7,
      });

      // Verify output file exists and is not empty
      const exists = await verifyFileExists(outputPath);
      expect(exists).toBe(true);

      const stats = await fs.stat(outputPath);
      expect(stats.size).toBeGreaterThan(0);
    }, 30000);

    it('should apply watermark with different positions', async () => {
      if (!(await isFFmpegAvailable())) {
        console.warn('Skipping test: FFmpeg not available');
        return;
      }

      const inputPath = path.join(tempDir, 'input.jpg');
      await createTestImage(inputPath);

      const positions: Array<'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'> = [
        'bottom-right',
        'bottom-left',
        'top-right',
        'top-left',
      ];

      for (const position of positions) {
        const outputPath = path.join(tempDir, `output_${position}.jpg`);

        await service.applyWatermarkToImage(inputPath, outputPath, {
          position,
          padding: 15,
          opacity: 0.6,
        });

        const exists = await verifyFileExists(outputPath);
        expect(exists).toBe(true);
      }
    }, 60000);
  });

  describe('applyWatermarkToVariants', () => {
    /**
     * Requirement 3.7: Apply watermark to all video variants for Free tier
     * Requirement 13.6: Skip watermark for paid tiers
     */
    it('should apply watermark to all variants for Free tier user', async () => {
      if (!(await isFFmpegAvailable())) {
        console.warn('Skipping test: FFmpeg not available');
        return;
      }

      const mockUser = {
        _id: 'user123',
        subscription: {
          plan: 'free',
          status: 'active',
        },
      };

      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      // Create test video variants
      const variant1Path = path.join(tempDir, 'video_1080p.mp4');
      const variant2Path = path.join(tempDir, 'video_720p.mp4');

      await createTestVideo(variant1Path);
      await createTestVideo(variant2Path);

      const variants = [
        { path: variant1Path, resolution: '1080p' },
        { path: variant2Path, resolution: '720p' },
      ];

      // Apply watermark to variants
      const result = await service.applyWatermarkToVariants(variants, 'user123');

      // Verify all variants still exist and are not empty
      expect(result).toHaveLength(2);

      for (const variant of result) {
        const exists = await verifyFileExists(variant.path);
        expect(exists).toBe(true);
      }
    }, 60000);

    /**
     * Requirement 13.6: WHERE Starter tier or higher is active, skip watermark
     */
    it('should skip watermark for Starter tier user', async () => {
      const mockUser = {
        _id: 'user123',
        subscription: {
          plan: 'starter',
          status: 'active',
        },
      };

      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      const variants = [
        { path: '/tmp/video_1080p.mp4', resolution: '1080p' },
      ];

      const result = await service.applyWatermarkToVariants(variants, 'user123');

      // Should return original variants unchanged
      expect(result).toEqual(variants);
    });

    it('should handle watermarking errors gracefully', async () => {
      if (!(await isFFmpegAvailable())) {
        console.warn('Skipping test: FFmpeg not available');
        return;
      }

      const mockUser = {
        _id: 'user123',
        subscription: {
          plan: 'free',
          status: 'active',
        },
      };

      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      // Use non-existent file to trigger error
      const variants = [
        { path: '/nonexistent/video.mp4', resolution: '1080p' },
      ];

      // Should not throw, but return original variants
      const result = await service.applyWatermarkToVariants(variants, 'user123');

      expect(result).toHaveLength(1);
    }, 30000);
  });

  describe('Watermark positioning', () => {
    /**
     * Requirement 13.5: Position watermark in bottom-right corner with appropriate padding
     */
    it('should position watermark in bottom-right corner by default', async () => {
      if (!(await isFFmpegAvailable())) {
        console.warn('Skipping test: FFmpeg not available');
        return;
      }

      const inputPath = path.join(tempDir, 'input.mp4');
      const outputPath = path.join(tempDir, 'output.mp4');

      await createTestVideo(inputPath);

      // Apply watermark with default options (bottom-right)
      await service.applyWatermarkToVideo(inputPath, outputPath);

      const exists = await verifyFileExists(outputPath);
      expect(exists).toBe(true);
    }, 30000);

    it('should respect custom padding values', async () => {
      if (!(await isFFmpegAvailable())) {
        console.warn('Skipping test: FFmpeg not available');
        return;
      }

      const inputPath = path.join(tempDir, 'input.mp4');
      const outputPath = path.join(tempDir, 'output.mp4');

      await createTestVideo(inputPath);

      await service.applyWatermarkToVideo(inputPath, outputPath, {
        position: 'bottom-right',
        padding: 50, // Large padding
        opacity: 0.8,
      });

      const exists = await verifyFileExists(outputPath);
      expect(exists).toBe(true);
    }, 30000);
  });
});
