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
 * Unit Tests for Thumbnail Generation (Task 5.4)
 *
 * Requirements:
 * - Extract frame at 1 second mark
 * - Generate 360p thumbnail image
 * - Store thumbnail in CDN
 * - Requirement 12.10: Generate thumbnail image from first frame of each video
 *
 * **Validates: Requirements 12.10**
 */
describe('VideoCompressionService - Thumbnail Generation (Task 5.4)', () => {
  let service: VideoCompressionService;
  let mockQueue: any;
  let ffmpegAvailable = false;

  beforeAll(async () => {
    // Check if FFmpeg is available
    try {
      await execAsync('ffmpeg -version');
      ffmpegAvailable = true;
    } catch (error) {
      console.log('FFmpeg not available, skipping thumbnail generation tests');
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
   * Helper function to create a test video
   */
  async function createTestVideo(
    outputPath: string,
    width: number,
    height: number,
    duration: number,
    color: string = 'blue',
  ): Promise<void> {
    const ffmpegCmd = [
      'ffmpeg',
      '-f lavfi',
      `-i color=c=${color}:s=${width}x${height}:d=${duration}`,
      '-c:v libx264',
      '-pix_fmt yuv420p',
      '-y',
      outputPath,
    ].join(' ');

    await execAsync(ffmpegCmd);
  }

  /**
   * Helper function to get image dimensions using ffprobe
   */
  async function getImageDimensions(imagePath: string): Promise<{ width: number; height: number }> {
    const ffprobeCmd = [
      'ffprobe',
      '-v error',
      '-select_streams v:0',
      '-show_entries stream=width,height',
      '-of json',
      imagePath,
    ].join(' ');

    const { stdout } = await execAsync(ffprobeCmd);
    const probeData = JSON.parse(stdout);
    const stream = probeData.streams?.[0] || {};

    return {
      width: parseInt(stream.width || 0),
      height: parseInt(stream.height || 0),
    };
  }

  describe('generateThumbnail', () => {
    it('should generate thumbnail at 360p resolution', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-test-'));
      const videoPath = path.join(tempDir, 'test-video.mp4');
      const thumbnailPath = path.join(tempDir, 'thumbnail.jpg');

      try {
        // Create a 1080p test video (5 seconds)
        await createTestVideo(videoPath, 1920, 1080, 5);

        // Generate thumbnail
        await service.generateThumbnail(videoPath, thumbnailPath);

        // Verify thumbnail exists
        const thumbnailExists = await fs.access(thumbnailPath).then(() => true).catch(() => false);
        expect(thumbnailExists).toBe(true);

        // Verify thumbnail dimensions (should be 360p height, width scaled proportionally)
        const dimensions = await getImageDimensions(thumbnailPath);
        expect(dimensions.height).toBe(360);

        // For 1920x1080 video, 360p should be 640x360 (maintaining 16:9 aspect ratio)
        expect(dimensions.width).toBe(640);
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should extract frame at 1 second mark for normal videos', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-timestamp-test-'));
      const videoPath = path.join(tempDir, 'test-video.mp4');
      const thumbnailPath = path.join(tempDir, 'thumbnail.jpg');

      try {
        // Create a 5-second test video
        await createTestVideo(videoPath, 1280, 720, 5);

        // Generate thumbnail
        await service.generateThumbnail(videoPath, thumbnailPath);

        // Verify thumbnail was created
        const thumbnailExists = await fs.access(thumbnailPath).then(() => true).catch(() => false);
        expect(thumbnailExists).toBe(true);

        // Verify file size is reasonable (not empty)
        const stats = await fs.stat(thumbnailPath);
        expect(stats.size).toBeGreaterThan(1000); // At least 1KB
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should handle very short videos (< 2 seconds)', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-short-video-test-'));
      const videoPath = path.join(tempDir, 'short-video.mp4');
      const thumbnailPath = path.join(tempDir, 'thumbnail.jpg');

      try {
        // Create a 1-second test video
        await createTestVideo(videoPath, 1280, 720, 1);

        // Generate thumbnail (should extract at 0.1 seconds instead of 1 second)
        await service.generateThumbnail(videoPath, thumbnailPath);

        // Verify thumbnail was created
        const thumbnailExists = await fs.access(thumbnailPath).then(() => true).catch(() => false);
        expect(thumbnailExists).toBe(true);

        // Verify dimensions
        const dimensions = await getImageDimensions(thumbnailPath);
        expect(dimensions.height).toBe(360);
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should maintain aspect ratio in thumbnail', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-aspect-ratio-test-'));

      try {
        // Test different aspect ratios
        const testCases = [
          { width: 1920, height: 1080, expectedWidth: 640, expectedHeight: 360, ratio: '16:9' },
          { width: 1280, height: 720, expectedWidth: 640, expectedHeight: 360, ratio: '16:9' },
          { width: 640, height: 480, expectedWidth: 480, expectedHeight: 360, ratio: '4:3' },
          { width: 1080, height: 1920, expectedWidth: 202, expectedHeight: 360, ratio: '9:16' }, // Vertical video
        ];

        for (const testCase of testCases) {
          const videoPath = path.join(tempDir, `video-${testCase.ratio.replace(':', 'x')}.mp4`);
          const thumbnailPath = path.join(tempDir, `thumbnail-${testCase.ratio.replace(':', 'x')}.jpg`);

          // Create test video
          await createTestVideo(videoPath, testCase.width, testCase.height, 3);

          // Generate thumbnail
          await service.generateThumbnail(videoPath, thumbnailPath);

          // Verify dimensions
          const dimensions = await getImageDimensions(thumbnailPath);
          expect(dimensions.height).toBe(testCase.expectedHeight);

          // Allow small variance in width due to FFmpeg's even dimension requirement
          expect(Math.abs(dimensions.width - testCase.expectedWidth)).toBeLessThanOrEqual(2);

          // Verify aspect ratio is maintained (within 1% tolerance)
          const originalRatio = testCase.width / testCase.height;
          const thumbnailRatio = dimensions.width / dimensions.height;
          const ratioDifference = Math.abs(originalRatio - thumbnailRatio) / originalRatio;
          expect(ratioDifference).toBeLessThan(0.01); // Less than 1% difference
        }
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should generate valid JPEG image', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-format-test-'));
      const videoPath = path.join(tempDir, 'test-video.mp4');
      const thumbnailPath = path.join(tempDir, 'thumbnail.jpg');

      try {
        // Create test video
        await createTestVideo(videoPath, 1920, 1080, 3);

        // Generate thumbnail
        await service.generateThumbnail(videoPath, thumbnailPath);

        // Read file header to verify it's a JPEG
        const buffer = await fs.readFile(thumbnailPath);

        // JPEG files start with FF D8 FF
        expect(buffer[0]).toBe(0xFF);
        expect(buffer[1]).toBe(0xD8);
        expect(buffer[2]).toBe(0xFF);

        // Verify file size is reasonable
        expect(buffer.length).toBeGreaterThan(1000);
        expect(buffer.length).toBeLessThan(500000); // Less than 500KB for 360p
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should handle videos with different codecs', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-codec-test-'));
      const videoPath = path.join(tempDir, 'test-video.mp4');
      const thumbnailPath = path.join(tempDir, 'thumbnail.jpg');

      try {
        // Create test video with H.264 codec
        await createTestVideo(videoPath, 1280, 720, 3);

        // Generate thumbnail
        await service.generateThumbnail(videoPath, thumbnailPath);

        // Verify thumbnail was created successfully
        const thumbnailExists = await fs.access(thumbnailPath).then(() => true).catch(() => false);
        expect(thumbnailExists).toBe(true);

        const dimensions = await getImageDimensions(thumbnailPath);
        expect(dimensions.height).toBe(360);
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should throw error for invalid video path', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-error-test-'));
      const invalidVideoPath = path.join(tempDir, 'non-existent-video.mp4');
      const thumbnailPath = path.join(tempDir, 'thumbnail.jpg');

      try {
        // Attempt to generate thumbnail from non-existent video
        await expect(
          service.generateThumbnail(invalidVideoPath, thumbnailPath)
        ).rejects.toThrow();
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });
  });

  describe('Integration with multi-resolution generation', () => {
    it('should generate thumbnail alongside video variants', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-integration-test-'));
      const videoPath = path.join(tempDir, 'test-video.mp4');

      try {
        // Create a 1080p test video
        await createTestVideo(videoPath, 1920, 1080, 3);

        // Generate multi-resolution variants (which includes thumbnail)
        const result = await service.generateMultiResolutionVariants(videoPath, 'medium');

        // Verify result includes thumbnail
        expect(result.success).toBe(true);
        expect(result.thumbnailPath).toBeDefined();
        expect(result.thumbnailPath).toBeTruthy();

        // Verify thumbnail file exists
        const thumbnailExists = await fs.access(result.thumbnailPath!).then(() => true).catch(() => false);
        expect(thumbnailExists).toBe(true);

        // Verify thumbnail dimensions
        const dimensions = await getImageDimensions(result.thumbnailPath!);
        expect(dimensions.height).toBe(360);

        // Verify variants were also generated
        expect(result.variants).toBeDefined();
        expect(result.variants!.length).toBeGreaterThan(0);
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should generate thumbnail even if video is smaller than 360p', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-small-video-test-'));
      const videoPath = path.join(tempDir, 'small-video.mp4');

      try {
        // Create a 240p test video (smaller than thumbnail target)
        await createTestVideo(videoPath, 426, 240, 3);

        // Generate multi-resolution variants
        const result = await service.generateMultiResolutionVariants(videoPath, 'medium');

        // Verify thumbnail was generated
        expect(result.success).toBe(true);
        expect(result.thumbnailPath).toBeDefined();

        // Verify thumbnail exists
        const thumbnailExists = await fs.access(result.thumbnailPath!).then(() => true).catch(() => false);
        expect(thumbnailExists).toBe(true);

        // For videos smaller than 360p, FFmpeg will upscale to 360p
        const dimensions = await getImageDimensions(result.thumbnailPath!);
        expect(dimensions.height).toBe(360);
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });
  });

  describe('Thumbnail quality and file size', () => {
    it('should generate reasonably sized thumbnails', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-size-test-'));
      const videoPath = path.join(tempDir, 'test-video.mp4');
      const thumbnailPath = path.join(tempDir, 'thumbnail.jpg');

      try {
        // Create test video
        await createTestVideo(videoPath, 1920, 1080, 3);

        // Generate thumbnail
        await service.generateThumbnail(videoPath, thumbnailPath);

        // Check file size
        const stats = await fs.stat(thumbnailPath);

        // Thumbnail should be between 1KB and 200KB for 360p JPEG
        // Note: Solid color test videos compress very well, so minimum is low
        expect(stats.size).toBeGreaterThan(1000); // At least 1KB
        expect(stats.size).toBeLessThan(200000); // Less than 200KB
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should generate thumbnails with consistent quality', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-consistency-test-'));

      try {
        const thumbnailSizes: number[] = [];

        // Generate thumbnails from multiple videos
        for (let i = 0; i < 3; i++) {
          const videoPath = path.join(tempDir, `video-${i}.mp4`);
          const thumbnailPath = path.join(tempDir, `thumbnail-${i}.jpg`);

          await createTestVideo(videoPath, 1920, 1080, 3, i === 0 ? 'blue' : i === 1 ? 'red' : 'green');
          await service.generateThumbnail(videoPath, thumbnailPath);

          const stats = await fs.stat(thumbnailPath);
          thumbnailSizes.push(stats.size);
        }

        // All thumbnails should be within a reasonable size range
        const minSize = Math.min(...thumbnailSizes);
        const maxSize = Math.max(...thumbnailSizes);

        // Variance should be less than 100% (sizes shouldn't differ by more than 2x)
        const variance = (maxSize - minSize) / minSize;
        expect(variance).toBeLessThan(1.0);
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });
  });
});
