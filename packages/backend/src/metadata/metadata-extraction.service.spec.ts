import { Test, TestingModule } from '@nestjs/testing';
import { MetadataExtractionService } from './metadata-extraction.service';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

describe('MetadataExtractionService', () => {
  let service: MetadataExtractionService;
  let tempDir: string;
  let ffmpegAvailable: boolean;

  beforeAll(async () => {
    // Check if FFmpeg is available
    try {
      await execAsync('ffmpeg -version');
      ffmpegAvailable = true;
    } catch {
      ffmpegAvailable = false;
      console.warn('FFmpeg not available, skipping tests that require it');
    }
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MetadataExtractionService],
    }).compile();

    service = module.get<MetadataExtractionService>(MetadataExtractionService);

    // Create temporary directory for test files
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'metadata-test-'));
  });

  afterEach(async () => {
    // Clean up temporary directory
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      console.warn(`Failed to clean up temp directory: ${error}`);
    }
  });

  describe('isFFprobeAvailable', () => {
    it('should check if FFprobe is available', async () => {
      const available = await service.isFFprobeAvailable();
      expect(typeof available).toBe('boolean');
      expect(available).toBe(ffmpegAvailable);
    });
  });

  describe('extractVideoMetadata', () => {
    it('should extract metadata from a video file', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      // Create a test video file
      const videoPath = path.join(tempDir, 'test-video.mp4');
      await createTestVideo(videoPath, 1280, 720, 5);

      // Extract metadata
      const metadata = await service.extractVideoMetadata(videoPath);

      // Verify metadata
      expect(metadata).toBeDefined();
      expect(metadata.resolution.width).toBe(1280);
      expect(metadata.resolution.height).toBe(720);
      expect(metadata.duration).toBeGreaterThan(0);
      expect(metadata.duration).toBeLessThanOrEqual(6); // Allow some tolerance
      expect(metadata.size).toBeGreaterThan(0);
      expect(metadata.format).toBeDefined();
      expect(metadata.codec).toBeDefined();
      expect(metadata.codec).toBe('h264');
    });

    it('should extract bitrate and frame rate information', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const videoPath = path.join(tempDir, 'test-video-bitrate.mp4');
      await createTestVideo(videoPath, 1920, 1080, 3);

      const metadata = await service.extractVideoMetadata(videoPath);

      expect(metadata.bitrate).toBeDefined();
      expect(metadata.bitrate).toBeGreaterThan(0);
      expect(metadata.frameRate).toBeDefined();
      expect(metadata.frameRate).toBeGreaterThan(0);
    });

    it('should extract audio codec information', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const videoPath = path.join(tempDir, 'test-video-audio.mp4');
      await createTestVideo(videoPath, 640, 480, 2);

      const metadata = await service.extractVideoMetadata(videoPath);

      expect(metadata.audioCodec).toBeDefined();
      expect(metadata.audioCodec).toBe('aac');
    });

    it('should handle different video resolutions', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const testCases = [
        { width: 1920, height: 1080, name: '1080p' },
        { width: 1280, height: 720, name: '720p' },
        { width: 854, height: 480, name: '480p' },
        { width: 640, height: 360, name: '360p' },
      ];

      for (const testCase of testCases) {
        const videoPath = path.join(tempDir, `test-${testCase.name}.mp4`);
        await createTestVideo(videoPath, testCase.width, testCase.height, 1);

        const metadata = await service.extractVideoMetadata(videoPath);

        expect(metadata.resolution.width).toBe(testCase.width);
        expect(metadata.resolution.height).toBe(testCase.height);
      }
    });

    it('should handle different video durations', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const durations = [1, 3, 5, 10];

      for (const duration of durations) {
        const videoPath = path.join(tempDir, `test-${duration}s.mp4`);
        await createTestVideo(videoPath, 640, 480, duration);

        const metadata = await service.extractVideoMetadata(videoPath);

        // Allow 10% tolerance for duration
        expect(metadata.duration).toBeGreaterThan(duration * 0.9);
        expect(metadata.duration).toBeLessThan(duration * 1.1);
      }
    });

    it('should throw error for non-existent file', async () => {
      const nonExistentPath = path.join(tempDir, 'non-existent.mp4');

      await expect(service.extractVideoMetadata(nonExistentPath)).rejects.toThrow();
    });

    it('should throw error for invalid video file', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      // Create an invalid video file (just text)
      const invalidPath = path.join(tempDir, 'invalid.mp4');
      await fs.writeFile(invalidPath, 'This is not a video file');

      await expect(service.extractVideoMetadata(invalidPath)).rejects.toThrow();
    });
  });

  describe('extractImageMetadata', () => {
    it('should extract metadata from a JPEG image', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const imagePath = path.join(tempDir, 'test-image.jpg');
      await createTestImage(imagePath, 1920, 1080, 'jpg');

      const metadata = await service.extractImageMetadata(imagePath);

      expect(metadata).toBeDefined();
      expect(metadata.resolution.width).toBe(1920);
      expect(metadata.resolution.height).toBe(1080);
      expect(metadata.size).toBeGreaterThan(0);
      expect(metadata.format).toBe('jpeg');
    });

    it('should extract metadata from a PNG image', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const imagePath = path.join(tempDir, 'test-image.png');
      await createTestImage(imagePath, 1280, 720, 'png');

      const metadata = await service.extractImageMetadata(imagePath);

      expect(metadata.resolution.width).toBe(1280);
      expect(metadata.resolution.height).toBe(720);
      expect(metadata.format).toBe('png');
      expect(metadata.hasAlpha).toBe(true);
    });

    it('should handle different image resolutions', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const testCases = [
        { width: 3840, height: 2160, name: '4K' },
        { width: 1920, height: 1080, name: 'FHD' },
        { width: 1280, height: 720, name: 'HD' },
        { width: 640, height: 480, name: 'SD' },
      ];

      for (const testCase of testCases) {
        const imagePath = path.join(tempDir, `test-${testCase.name}.jpg`);
        await createTestImage(imagePath, testCase.width, testCase.height, 'jpg');

        const metadata = await service.extractImageMetadata(imagePath);

        expect(metadata.resolution.width).toBe(testCase.width);
        expect(metadata.resolution.height).toBe(testCase.height);
      }
    });

    it('should detect alpha channel in PNG images', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const pngPath = path.join(tempDir, 'test-alpha.png');
      await createTestImage(pngPath, 800, 600, 'png');

      const metadata = await service.extractImageMetadata(pngPath);

      expect(metadata.hasAlpha).toBe(true);
    });

    it('should throw error for non-existent image file', async () => {
      const nonExistentPath = path.join(tempDir, 'non-existent.jpg');

      await expect(service.extractImageMetadata(nonExistentPath)).rejects.toThrow();
    });
  });

  describe('extractMetadata (auto-detect)', () => {
    it('should auto-detect and extract video metadata', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const videoPath = path.join(tempDir, 'auto-detect.mp4');
      await createTestVideo(videoPath, 1280, 720, 3);

      const metadata = await service.extractMetadata(videoPath);

      expect(metadata).toBeDefined();
      expect('duration' in metadata).toBe(true);
      expect('codec' in metadata).toBe(true);
      expect(metadata.resolution.width).toBe(1280);
      expect(metadata.resolution.height).toBe(720);
    });

    it('should auto-detect and extract image metadata', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const imagePath = path.join(tempDir, 'auto-detect.jpg');
      await createTestImage(imagePath, 1920, 1080, 'jpg');

      const metadata = await service.extractMetadata(imagePath);

      expect(metadata).toBeDefined();
      expect('duration' in metadata).toBe(false);
      expect(metadata.resolution.width).toBe(1920);
      expect(metadata.resolution.height).toBe(1080);
    });

    it('should use type hint when provided', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const videoPath = path.join(tempDir, 'hint-test.mp4');
      await createTestVideo(videoPath, 640, 480, 2);

      const metadata = await service.extractMetadata(videoPath, 'video');

      expect('duration' in metadata).toBe(true);
      expect('codec' in metadata).toBe(true);
    });

    it('should throw error for unsupported file type', async () => {
      const unsupportedPath = path.join(tempDir, 'test.txt');
      await fs.writeFile(unsupportedPath, 'test content');

      await expect(service.extractMetadata(unsupportedPath)).rejects.toThrow(
        'Unsupported file type',
      );
    });
  });
});

/**
 * Helper function to create a test video file using FFmpeg
 */
async function createTestVideo(
  outputPath: string,
  width: number,
  height: number,
  duration: number,
): Promise<void> {
  const ffmpegCmd = [
    'ffmpeg',
    '-f lavfi',
    `-i testsrc=duration=${duration}:size=${width}x${height}:rate=30`,
    '-f lavfi',
    '-i sine=frequency=1000:duration=' + duration,
    '-c:v libx264',
    '-preset ultrafast',
    '-c:a aac',
    '-y',
    `"${outputPath}"`,
  ].join(' ');

  await execAsync(ffmpegCmd);
}

/**
 * Helper function to create a test image file using FFmpeg
 */
async function createTestImage(
  outputPath: string,
  width: number,
  height: number,
  format: 'jpg' | 'png',
): Promise<void> {
  const ffmpegCmd = [
    'ffmpeg',
    '-f lavfi',
    `-i testsrc=duration=1:size=${width}x${height}:rate=1`,
    '-frames:v 1',
    '-y',
    `"${outputPath}"`,
  ].join(' ');

  await execAsync(ffmpegCmd);
}
