import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { VideoCompressionService } from './video-compression.service';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Unit Tests for Multi-Resolution Video Generation
 *
 * Task 5.3: Implement multi-resolution video generation
 * Requirements:
 * - 12.4: Generate 1080p, 720p, and 480p variants
 * - 12.6: Maintain aspect ratio during scaling
 */
describe('VideoCompressionService - Multi-Resolution', () => {
  let service: VideoCompressionService;
  let mockQueue: any;
  let ffmpegAvailable = false;

  beforeAll(async () => {
    // Check if FFmpeg is available
    try {
      await execAsync('ffmpeg -version');
      ffmpegAvailable = true;
    } catch (error) {
      console.warn('FFmpeg not available - skipping multi-resolution tests');
      ffmpegAvailable = false;
    }
  });

  beforeEach(async () => {
    mockQueue = {
      add: jest.fn().mockResolvedValue({ id: 'test-job-id' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VideoCompressionService,
        {
          provide: getQueueToken('video-compression'),
          useValue: mockQueue,
        },
      ],
    }).compile();

    service = module.get<VideoCompressionService>(VideoCompressionService);
  });

  /**
   * Helper function to create a test video file
   */
  const createTestVideo = async (
    outputPath: string,
    width: number = 1920,
    height: number = 1080,
    duration: number = 2,
  ): Promise<void> => {
    // Generate a test video using FFmpeg
    const ffmpegCmd = [
      'ffmpeg',
      '-f lavfi',
      `-i testsrc=size=${width}x${height}:duration=${duration}:rate=30`,
      '-c:v libx264',
      '-preset ultrafast',
      '-y',
      outputPath,
    ].join(' ');

    await execAsync(ffmpegCmd);
  };

  describe('generateMultiResolutionVariants', () => {
    it('should generate multiple resolution variants for 1080p video', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test - FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-video-'));
      const testVideoPath = path.join(tempDir, 'test-1080p.mp4');

      try {
        // Create a 1080p test video
        await createTestVideo(testVideoPath, 1920, 1080, 2);

        // Generate multi-resolution variants
        const result = await service.generateMultiResolutionVariants(testVideoPath, 'medium');

        // Verify result
        expect(result.success).toBe(true);
        expect(result.variants).toBeDefined();
        expect(result.variants!.length).toBeGreaterThan(0);
        expect(result.thumbnailPath).toBeDefined();
        expect(result.metadata).toBeDefined();

        // Verify all expected resolutions are generated
        const resolutions = result.variants!.map((v) => v.resolution);
        expect(resolutions).toContain('1080p');
        expect(resolutions).toContain('720p');
        expect(resolutions).toContain('480p');

        // Verify each variant has correct properties
        for (const variant of result.variants!) {
          expect(variant.outputPath).toBeDefined();
          expect(variant.resolution).toBeDefined();
          expect(variant.width).toBeGreaterThan(0);
          expect(variant.height).toBeGreaterThan(0);
          expect(variant.size).toBeGreaterThan(0);

          // Verify file exists
          const stats = await fs.stat(variant.outputPath);
          expect(stats.size).toBeGreaterThan(0);
        }

        // Verify thumbnail exists
        const thumbnailStats = await fs.stat(result.thumbnailPath!);
        expect(thumbnailStats.size).toBeGreaterThan(0);
      } finally {
        // Clean up
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    }, 60000); // 60 second timeout for video processing

    it('should maintain aspect ratio in all variants', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test - FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-video-'));
      const testVideoPath = path.join(tempDir, 'test-1080p.mp4');

      try {
        // Create a 1080p test video (16:9 aspect ratio)
        await createTestVideo(testVideoPath, 1920, 1080, 2);

        // Generate multi-resolution variants
        const result = await service.generateMultiResolutionVariants(testVideoPath, 'medium');

        expect(result.success).toBe(true);
        expect(result.variants).toBeDefined();

        // Verify aspect ratio is maintained (16:9 = 1.777...)
        const expectedAspectRatio = 1920 / 1080;
        const tolerance = 0.01; // Allow 1% tolerance

        for (const variant of result.variants!) {
          const aspectRatio = variant.width / variant.height;
          const difference = Math.abs(aspectRatio - expectedAspectRatio);

          expect(difference).toBeLessThan(tolerance);
        }
      } finally {
        // Clean up
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    }, 60000);

    it('should only generate variants smaller than or equal to original resolution', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test - FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-video-'));
      const testVideoPath = path.join(tempDir, 'test-720p.mp4');

      try {
        // Create a 720p test video (smaller than 1080p)
        await createTestVideo(testVideoPath, 1280, 720, 2);

        // Generate multi-resolution variants
        const result = await service.generateMultiResolutionVariants(testVideoPath, 'medium');

        expect(result.success).toBe(true);
        expect(result.variants).toBeDefined();

        // Should only generate 720p and 480p (not 1080p)
        const resolutions = result.variants!.map((v) => v.resolution);
        expect(resolutions).toContain('720p');
        expect(resolutions).toContain('480p');
        expect(resolutions).not.toContain('1080p');

        // Verify no variant is larger than original
        for (const variant of result.variants!) {
          expect(variant.height).toBeLessThanOrEqual(720);
        }
      } finally {
        // Clean up
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    }, 60000);

    it('should handle very small videos (smaller than 480p)', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test - FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-video-'));
      const testVideoPath = path.join(tempDir, 'test-360p.mp4');

      try {
        // Create a 360p test video (smaller than all standard resolutions)
        await createTestVideo(testVideoPath, 640, 360, 2);

        // Generate multi-resolution variants
        const result = await service.generateMultiResolutionVariants(testVideoPath, 'medium');

        expect(result.success).toBe(true);
        expect(result.variants).toBeDefined();

        // Should generate at least one variant at original resolution
        expect(result.variants!.length).toBeGreaterThan(0);

        // Verify no variant is larger than original
        for (const variant of result.variants!) {
          expect(variant.height).toBeLessThanOrEqual(360);
        }
      } finally {
        // Clean up
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    }, 60000);

    it('should apply correct quality settings to all variants', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test - FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-video-'));
      const testVideoPath = path.join(tempDir, 'test-1080p.mp4');

      try {
        // Create a 1080p test video
        await createTestVideo(testVideoPath, 1920, 1080, 2);

        // Test with different quality presets
        const qualities: Array<'low' | 'medium' | 'high'> = ['low', 'medium', 'high'];

        for (const quality of qualities) {
          const result = await service.generateMultiResolutionVariants(testVideoPath, quality);

          expect(result.success).toBe(true);
          expect(result.variants).toBeDefined();
          expect(result.variants!.length).toBeGreaterThan(0);

          // All variants should be successfully generated
          for (const variant of result.variants!) {
            expect(variant.size).toBeGreaterThan(0);
            const stats = await fs.stat(variant.outputPath);
            expect(stats.size).toBeGreaterThan(0);
          }

          // Clean up variant files
          for (const variant of result.variants!) {
            await fs.unlink(variant.outputPath);
          }
        }
      } finally {
        // Clean up
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    }, 120000); // 2 minute timeout for multiple quality tests

    it('should generate valid H.264 encoded videos', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test - FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-video-'));
      const testVideoPath = path.join(tempDir, 'test-1080p.mp4');

      try {
        // Create a 1080p test video
        await createTestVideo(testVideoPath, 1920, 1080, 2);

        // Generate multi-resolution variants
        const result = await service.generateMultiResolutionVariants(testVideoPath, 'medium');

        expect(result.success).toBe(true);
        expect(result.variants).toBeDefined();

        // Verify each variant is H.264 encoded
        for (const variant of result.variants!) {
          // Use ffprobe to check codec
          const ffprobeCmd = [
            'ffprobe',
            '-v error',
            '-select_streams v:0',
            '-show_entries stream=codec_name',
            '-of default=noprint_wrappers=1:nokey=1',
            variant.outputPath,
          ].join(' ');

          const { stdout } = await execAsync(ffprobeCmd);
          const codec = stdout.trim();

          expect(codec).toBe('h264');
        }
      } finally {
        // Clean up
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    }, 60000);
  });
});
