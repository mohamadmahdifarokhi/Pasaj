import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { VideoCompressionService } from './video-compression.service';
import * as fc from 'fast-check';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Property-Based Tests for Video Compression
 *
 * **Property 2: Compression Quality Preservation**
 * **Validates: Requirements 3.3**
 *
 * This test verifies that compressed videos are smaller than originals
 * while maintaining quality (resolution preserved, no corruption, correct codec).
 */
describe('VideoCompressionService - Property-Based Tests', () => {
  let service: VideoCompressionService;
  let mockQueue: any;
  let ffmpegAvailable = false;

  beforeAll(async () => {
    // Check if FFmpeg is available
    try {
      await execAsync('ffmpeg -version');
      ffmpegAvailable = true;
    } catch (error) {
      console.log('FFmpeg not available, skipping property-based compression tests');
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

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Property 2: Compression Quality Preservation', () => {
    /**
     * Custom arbitraries for generating test video parameters
     */
    const videoResolutionArbitrary = fc.constantFrom(
      { width: 320, height: 240, label: '240p' },
      { width: 640, height: 480, label: '480p' },
      { width: 1280, height: 720, label: '720p' },
    );

    const videoDurationArbitrary = fc.constantFrom(1, 2, 3);

    const qualityPresetArbitrary = fc.constantFrom<'low' | 'medium' | 'high'>(
      'low',
      'medium',
      'high',
    );

    const videoColorArbitrary = fc.constantFrom(
      'black',
      'white',
      'red',
      'blue',
      'green',
    );

    /**
     * Helper function to create a test video file
     */
    async function createTestVideo(
      outputPath: string,
      width: number,
      height: number,
      duration: number,
      color: string,
    ): Promise<void> {
      const ffmpegCmd = [
        'ffmpeg',
        '-f lavfi',
        `-i color=c=${color}:s=${width}x${height}:d=${duration}`,
        '-c:v libx264',
        '-preset ultrafast',
        '-crf 23',
        '-y',
        outputPath,
      ].join(' ');

      await execAsync(ffmpegCmd);
    }

    /**
     * Helper function to get file size
     */
    async function getFileSize(filePath: string): Promise<number> {
      const stats = await fs.stat(filePath);
      return stats.size;
    }

    it(
      'should produce compressed files smaller than originals while preserving resolution',
      async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping test: FFmpeg not available');
          return;
        }

        await fc.assert(
          fc.asyncProperty(
            videoResolutionArbitrary,
            videoDurationArbitrary,
            qualityPresetArbitrary,
            videoColorArbitrary,
            async (resolution, duration, quality, color) => {
              const tempDir = await fs.mkdtemp(
                path.join(os.tmpdir(), 'video-compression-test-'),
              );

              try {
                // Create test video
                const inputPath = path.join(tempDir, 'input.mp4');
                await createTestVideo(
                  inputPath,
                  resolution.width,
                  resolution.height,
                  duration,
                  color,
                );

                // Get original file size
                const originalSize = await getFileSize(inputPath);

                // Compress video
                const result = await service.compressVideo(inputPath, quality);

                // Verify compression succeeded
                expect(result.success).toBe(true);
                expect(result.outputPath).toBeDefined();
                expect(result.metadata).toBeDefined();

                if (!result.outputPath || !result.metadata) {
                  throw new Error('Compression failed: missing output or metadata');
                }

                // Get compressed file size
                const compressedSize = await getFileSize(result.outputPath);

                // Property 1: Compressed file should be smaller than original
                expect(compressedSize).toBeLessThan(originalSize);

                // Property 2: Resolution should be preserved (or scaled down for low quality)
                if (quality === 'low') {
                  // Low quality scales to 720p max
                  expect(result.metadata.resolution.height).toBeLessThanOrEqual(720);
                  // Aspect ratio should be preserved
                  const originalAspect = resolution.width / resolution.height;
                  const compressedAspect =
                    result.metadata.resolution.width / result.metadata.resolution.height;
                  expect(Math.abs(originalAspect - compressedAspect)).toBeLessThan(0.1);
                } else {
                  // Medium and high quality preserve original resolution
                  expect(result.metadata.resolution.width).toBe(resolution.width);
                  expect(result.metadata.resolution.height).toBe(resolution.height);
                }

                // Property 3: Duration should be preserved (within 0.5 second tolerance)
                expect(Math.abs(result.metadata.duration - duration)).toBeLessThan(0.5);

                // Property 4: Codec should be H.264 (Requirement 3.3)
                expect(result.metadata.codec).toBe('h264');

                // Property 5: File should not be corrupted (size > 0)
                expect(result.metadata.size).toBeGreaterThan(0);

                // Property 6: Thumbnail should be generated
                expect(result.thumbnailPath).toBeDefined();
                if (result.thumbnailPath) {
                  const thumbnailExists = await fs
                    .access(result.thumbnailPath)
                    .then(() => true)
                    .catch(() => false);
                  expect(thumbnailExists).toBe(true);
                }
              } finally {
                // Clean up
                await fs.rm(tempDir, { recursive: true, force: true });
              }
            },
          ),
          { numRuns: 25 }, // Reduced from 100 to 25 for faster execution
        );
      },
      120000, // 2 minute timeout for property-based test with video processing
    );

    it(
      'should maintain consistent compression ratios across different quality presets',
      async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping test: FFmpeg not available');
          return;
        }

        await fc.assert(
          fc.asyncProperty(
            videoResolutionArbitrary,
            videoDurationArbitrary,
            videoColorArbitrary,
            async (resolution, duration, color) => {
              const tempDir = await fs.mkdtemp(
                path.join(os.tmpdir(), 'video-compression-ratio-test-'),
              );

              try {
                // Create test video
                const inputPath = path.join(tempDir, 'input.mp4');
                await createTestVideo(
                  inputPath,
                  resolution.width,
                  resolution.height,
                  duration,
                  color,
                );

                const originalSize = await getFileSize(inputPath);

                // Compress with all quality presets
                const qualities: Array<'low' | 'medium' | 'high'> = ['low', 'medium', 'high'];
                const compressionRatios: number[] = [];

                for (const quality of qualities) {
                  const result = await service.compressVideo(inputPath, quality);

                  expect(result.success).toBe(true);
                  expect(result.outputPath).toBeDefined();

                  if (result.outputPath) {
                    const compressedSize = await getFileSize(result.outputPath);
                    const ratio = compressedSize / originalSize;
                    compressionRatios.push(ratio);

                    // Clean up compressed file
                    await fs.unlink(result.outputPath);
                  }
                }

                // Property: Low quality should have smallest size, high quality should have largest
                // compressionRatios[0] = low, [1] = medium, [2] = high
                expect(compressionRatios[0]).toBeLessThanOrEqual(compressionRatios[1]);
                expect(compressionRatios[1]).toBeLessThanOrEqual(compressionRatios[2]);

                // Property: All compressed files should be smaller than original
                compressionRatios.forEach((ratio) => {
                  expect(ratio).toBeLessThan(1.0);
                });
              } finally {
                // Clean up
                await fs.rm(tempDir, { recursive: true, force: true });
              }
            },
          ),
          { numRuns: 20 }, // Reduced for faster execution
        );
      },
      120000, // 2 minute timeout
    );

    it(
      'should handle various video resolutions without corruption',
      async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping test: FFmpeg not available');
          return;
        }

        await fc.assert(
          fc.asyncProperty(
            videoResolutionArbitrary,
            qualityPresetArbitrary,
            async (resolution, quality) => {
              const tempDir = await fs.mkdtemp(
                path.join(os.tmpdir(), 'video-resolution-test-'),
              );

              try {
                // Create test video with 2 second duration
                const inputPath = path.join(tempDir, 'input.mp4');
                await createTestVideo(
                  inputPath,
                  resolution.width,
                  resolution.height,
                  2,
                  'black',
                );

                // Compress video
                const result = await service.compressVideo(inputPath, quality);

                // Verify no corruption
                expect(result.success).toBe(true);
                expect(result.metadata).toBeDefined();
                expect(result.metadata!.size).toBeGreaterThan(0);
                expect(result.metadata!.codec).toBe('h264');

                // Verify output file is valid by checking metadata extraction
                if (result.outputPath) {
                  const metadata = await service.extractMetadata(result.outputPath);
                  expect(metadata.duration).toBeGreaterThan(0);
                  expect(metadata.resolution.width).toBeGreaterThan(0);
                  expect(metadata.resolution.height).toBeGreaterThan(0);
                }
              } finally {
                // Clean up
                await fs.rm(tempDir, { recursive: true, force: true });
              }
            },
          ),
          { numRuns: 25 }, // Reduced for faster execution
        );
      },
      120000, // 2 minute timeout
    );

    it(
      'should generate valid thumbnails for all compressed videos',
      async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping test: FFmpeg not available');
          return;
        }

        await fc.assert(
          fc.asyncProperty(
            videoResolutionArbitrary,
            qualityPresetArbitrary,
            videoColorArbitrary,
            async (resolution, quality, color) => {
              const tempDir = await fs.mkdtemp(
                path.join(os.tmpdir(), 'video-thumbnail-test-'),
              );

              try {
                // Create test video
                const inputPath = path.join(tempDir, 'input.mp4');
                await createTestVideo(
                  inputPath,
                  resolution.width,
                  resolution.height,
                  2,
                  color,
                );

                // Compress video
                const result = await service.compressVideo(inputPath, quality);

                // Verify thumbnail was generated
                expect(result.success).toBe(true);
                expect(result.thumbnailPath).toBeDefined();

                if (result.thumbnailPath) {
                  // Verify thumbnail file exists
                  const thumbnailStats = await fs.stat(result.thumbnailPath);
                  expect(thumbnailStats.size).toBeGreaterThan(0);

                  // Verify thumbnail is a valid image by checking it with ffprobe
                  const ffprobeCmd = [
                    'ffprobe',
                    '-v error',
                    '-select_streams v:0',
                    '-show_entries stream=width,height',
                    '-of json',
                    result.thumbnailPath,
                  ].join(' ');

                  const { stdout } = await execAsync(ffprobeCmd);
                  const probeData = JSON.parse(stdout);
                  const stream = probeData.streams?.[0];

                  expect(stream).toBeDefined();
                  expect(stream.width).toBeGreaterThan(0);
                  expect(stream.height).toBeGreaterThan(0);
                  // Thumbnail should be scaled to 360p height
                  expect(stream.height).toBe(360);
                }
              } finally {
                // Clean up
                await fs.rm(tempDir, { recursive: true, force: true });
              }
            },
          ),
          { numRuns: 20 }, // Reduced for faster execution
        );
      },
      120000, // 2 minute timeout
    );
  });
});
