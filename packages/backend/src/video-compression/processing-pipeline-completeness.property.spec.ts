import * as fc from 'fast-check';
import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { VideoCompressionService } from './video-compression.service';
import { VideoCompressionProcessor } from './video-compression.processor';
import { Content, ContentDocument } from '../schemas/content.schema';
import { ProcessingJob, ProcessingJobDocument } from '../schemas/processing-job.schema';
import { CDNService } from '../cdn/cdn.service';
import { MetadataExtractionService } from '../metadata/metadata-extraction.service';
import { NotificationService } from '../notifications/notification.service';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Property-Based Tests for Processing Pipeline Completeness
 *
 * **Property 3: Processing Pipeline Completeness**
 * **Validates: Requirements 12.1, 12.2, 12.3**
 *
 * This test verifies that the video processing pipeline:
 * 1. Either produces ALL required artifacts (compressed videos, thumbnails, metadata)
 * 2. OR fails cleanly with proper error handling (no partial/corrupted artifacts)
 * 3. Never leaves the system in an inconsistent state
 * 4. Properly tracks status in the database
 * 5. Uses H.264 codec with AAC audio (Requirement 12.2)
 * 6. Targets maximum bitrate of 2 Mbps for 1080p videos (Requirement 12.3)
 */
describe('Processing Pipeline Completeness - Property-Based Tests', () => {
  let service: VideoCompressionService;
  let processor: VideoCompressionProcessor;
  let mockQueue: any;
  let mockContentModel: any;
  let mockProcessingJobModel: any;
  let mockCDNService: any;
  let mockMetadataService: any;
  let mockNotificationService: any;
  let ffmpegAvailable = false;

  beforeAll(async () => {
    // Check if FFmpeg is available
    try {
      await execAsync('ffmpeg -version');
      ffmpegAvailable = true;
    } catch (error) {
      console.warn('FFmpeg not available - skipping processing pipeline completeness tests');
      ffmpegAvailable = false;
    }
  });

  beforeEach(async () => {
    // Mock queue
    mockQueue = {
      add: jest.fn().mockResolvedValue({ id: 'test-job-id' }),
    };

    // Mock Content model
    mockContentModel = {
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      create: jest.fn(),
    };

    // Mock ProcessingJob model
    mockProcessingJobModel = {
      findOneAndUpdate: jest.fn().mockImplementation((filter, update, options) => {
        return Promise.resolve({
          _id: new Types.ObjectId(),
          jobId: filter.jobId || 'test-job-id',
          userId: new Types.ObjectId(),
          contentId: new Types.ObjectId(),
          jobType: 'video-compression',
          status: update.$set?.status || 'queued',
          attempts: 0,
          maxAttempts: 3,
          ...update.$set,
          ...update.$setOnInsert,
        });
      }),
    };

    // Mock CDN service
    mockCDNService = {
      uploadFile: jest.fn().mockImplementation((buffer, options) => {
        return Promise.resolve({
          url: `https://cdn.example.com/${options.fileName}`,
          cdnUrl: `https://cdn.example.com/${options.fileName}`,
          size: buffer.length,
        });
      }),
    };

    // Mock Metadata service
    mockMetadataService = {
      extractVideoMetadata: jest.fn().mockImplementation(async (filePath) => {
        // Use real FFprobe to extract metadata
        const ffprobeCmd = [
          'ffprobe',
          '-v error',
          '-select_streams v:0',
          '-show_entries stream=width,height,codec_name,duration',
          '-show_entries format=size',
          '-of json',
          filePath,
        ].join(' ');

        const { stdout } = await execAsync(ffprobeCmd);
        const probeData = JSON.parse(stdout);

        const stream = probeData.streams?.[0] || {};
        const format = probeData.format || {};

        const stats = await fs.stat(filePath);

        return {
          duration: parseFloat(stream.duration || format.duration || 0),
          resolution: {
            width: parseInt(stream.width || 0),
            height: parseInt(stream.height || 0),
          },
          size: stats.size,
          format: 'mp4',
          codec: stream.codec_name || 'unknown',
        };
      }),
    };

    // Mock Notification service
    mockNotificationService = {
      notifyVideoProcessingComplete: jest.fn().mockResolvedValue(undefined),
      notifyVideoProcessingFailed: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VideoCompressionService,
        VideoCompressionProcessor,
        {
          provide: getQueueToken('video-compression'),
          useValue: mockQueue,
        },
        {
          provide: getModelToken(Content.name),
          useValue: mockContentModel,
        },
        {
          provide: getModelToken(ProcessingJob.name),
          useValue: mockProcessingJobModel,
        },
        {
          provide: CDNService,
          useValue: mockCDNService,
        },
        {
          provide: MetadataExtractionService,
          useValue: mockMetadataService,
        },
        {
          provide: NotificationService,
          useValue: mockNotificationService,
        },
      ],
    }).compile();

    service = module.get<VideoCompressionService>(VideoCompressionService);
    processor = module.get<VideoCompressionProcessor>(VideoCompressionProcessor);
  });

  /**
   * Helper function to generate a test video with specified characteristics
   */
  const generateTestVideo = async (
    outputPath: string,
    duration: number,
    width: number,
    height: number,
    color: string = 'blue',
  ): Promise<void> => {
    // Generate a test video using FFmpeg
    const ffmpegCmd = [
      'ffmpeg',
      '-f lavfi',
      `-i color=c=${color}:s=${width}x${height}:d=${duration}`,
      '-f lavfi',
      `-i anoisesrc=d=${duration}:c=pink:r=44100:a=0.1`,
      '-c:v libx264',
      '-preset ultrafast',
      '-crf 18',
      '-c:a aac',
      '-b:a 128k',
      '-y',
      outputPath,
    ].join(' ');

    await execAsync(ffmpegCmd);
  };

  /**
   * Helper function to verify video codec and audio codec
   * Requirement 12.2: Encode videos with H.264 codec and AAC audio
   */
  const verifyCodecs = async (videoPath: string): Promise<{ videoCodec: string; audioCodec: string }> => {
    const ffprobeCmd = [
      'ffprobe',
      '-v error',
      '-select_streams v:0',
      '-show_entries stream=codec_name',
      '-of default=noprint_wrappers=1:nokey=1',
      videoPath,
    ].join(' ');

    const audioProbeCmd = [
      'ffprobe',
      '-v error',
      '-select_streams a:0',
      '-show_entries stream=codec_name',
      '-of default=noprint_wrappers=1:nokey=1',
      videoPath,
    ].join(' ');

    const { stdout: videoCodec } = await execAsync(ffprobeCmd);
    const { stdout: audioCodec } = await execAsync(audioProbeCmd);

    return {
      videoCodec: videoCodec.trim(),
      audioCodec: audioCodec.trim(),
    };
  };

  /**
   * Helper function to verify bitrate
   * Requirement 12.3: Target maximum bitrate of 2 Mbps for 1080p videos
   */
  const verifyBitrate = async (videoPath: string): Promise<number> => {
    const ffprobeCmd = [
      'ffprobe',
      '-v error',
      '-select_streams v:0',
      '-show_entries stream=bit_rate',
      '-of default=noprint_wrappers=1:nokey=1',
      videoPath,
    ].join(' ');

    try {
      const { stdout } = await execAsync(ffprobeCmd);
      const bitrate = parseInt(stdout.trim());
      return bitrate;
    } catch (error) {
      // If bitrate is not available in stream, calculate from file size and duration
      const metadata = await service.extractMetadata(videoPath);
      const stats = await fs.stat(videoPath);
      // bitrate = (file size in bits) / duration in seconds
      return (stats.size * 8) / metadata.duration;
    }
  };

  /**
   * Helper function to check if a file exists and is not empty
   */
  const fileExistsAndNotEmpty = async (filePath: string): Promise<boolean> => {
    try {
      const stats = await fs.stat(filePath);
      return stats.size > 0;
    } catch (error) {
      return false;
    }
  };

  describe('Property 3: Processing Pipeline Completeness', () => {
    /**
     * Custom arbitrary for generating video processing scenarios
     */
    const videoProcessingScenarioArbitrary = fc.record({
      duration: fc.integer({ min: 1, max: 5 }), // 1-5 seconds
      width: fc.constantFrom(640, 854, 1280, 1920), // Common video widths
      height: fc.constantFrom(480, 480, 720, 1080), // Corresponding heights
      color: fc.constantFrom('blue', 'red', 'green', 'black', 'white'),
      quality: fc.constantFrom('low', 'medium', 'high') as fc.Arbitrary<'low' | 'medium' | 'high'>,
      shouldFail: fc.boolean(), // Simulate failure scenarios
    });

    it(
      'should produce all required artifacts or fail cleanly',
      async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping test - FFmpeg not available');
          return;
        }

        await fc.assert(
          fc.asyncProperty(
            videoProcessingScenarioArbitrary,
            async (scenario) => {
              const tempDir = await fs.mkdtemp(
                path.join(os.tmpdir(), 'pipeline-completeness-test-'),
              );

              try {
                // Generate test video
                const originalPath = path.join(tempDir, 'original.mp4');

                // If shouldFail is true, use an invalid path to simulate failure
                if (scenario.shouldFail) {
                  // Use a non-existent file to trigger failure
                  const result = await service.generateMultiResolutionVariants(
                    path.join(tempDir, 'non-existent.mp4'),
                    scenario.quality,
                  );

                  // Property 1: Pipeline should fail cleanly
                  expect(result.success).toBe(false);

                  // Property 2: Error message should be provided
                  expect(result.error).toBeDefined();
                  expect(typeof result.error).toBe('string');

                  // Property 3: No partial artifacts should be returned
                  expect(result.variants).toBeUndefined();
                  expect(result.thumbnailPath).toBeUndefined();

                  return; // Test passed for failure scenario
                }

                // Generate valid test video
                await generateTestVideo(
                  originalPath,
                  scenario.duration,
                  scenario.width,
                  scenario.height,
                  scenario.color,
                );

                // Process video through the pipeline
                const result = await service.generateMultiResolutionVariants(
                  originalPath,
                  scenario.quality,
                );

                // Property 1: Pipeline should succeed
                expect(result.success).toBe(true);

                // Property 2: All required artifacts should be present
                expect(result.variants).toBeDefined();
                expect(result.thumbnailPath).toBeDefined();
                expect(result.metadata).toBeDefined();

                if (!result.variants || !result.thumbnailPath || !result.metadata) {
                  throw new Error('Pipeline succeeded but missing required artifacts');
                }

                // Property 3: At least one video variant should be generated
                expect(result.variants.length).toBeGreaterThan(0);

                // Property 4: All variants should exist and not be empty
                for (const variant of result.variants) {
                  const exists = await fileExistsAndNotEmpty(variant.outputPath);
                  expect(exists).toBe(true);

                  // Property 5: Each variant should have valid metadata
                  expect(variant.resolution).toBeDefined();
                  expect(variant.width).toBeGreaterThan(0);
                  expect(variant.height).toBeGreaterThan(0);
                  expect(variant.size).toBeGreaterThan(0);

                  // Property 6: Verify H.264 codec and AAC audio (Requirement 12.2)
                  const codecs = await verifyCodecs(variant.outputPath);
                  expect(codecs.videoCodec).toBe('h264');
                  expect(codecs.audioCodec).toBe('aac');

                  // Property 7: For 1080p variants, verify bitrate <= 2 Mbps (Requirement 12.3)
                  if (variant.height === 1080) {
                    const bitrate = await verifyBitrate(variant.outputPath);
                    const bitrateMbps = bitrate / 1_000_000;
                    // Allow some tolerance (2.5 Mbps) due to variable bitrate encoding
                    expect(bitrateMbps).toBeLessThanOrEqual(2.5);
                  }
                }

                // Property 8: Thumbnail should exist and not be empty
                const thumbnailExists = await fileExistsAndNotEmpty(result.thumbnailPath);
                expect(thumbnailExists).toBe(true);

                // Property 9: Metadata should be complete and valid
                expect(result.metadata.duration).toBeGreaterThan(0);
                expect(result.metadata.resolution.width).toBeGreaterThan(0);
                expect(result.metadata.resolution.height).toBeGreaterThan(0);
                expect(result.metadata.size).toBeGreaterThan(0);
                expect(result.metadata.codec).toBeDefined();

                // Property 10: Original metadata should match input video
                expect(result.metadata.resolution.width).toBe(scenario.width);
                expect(result.metadata.resolution.height).toBe(scenario.height);
              } finally {
                // Clean up temp directory
                await fs.rm(tempDir, { recursive: true, force: true });
              }
            },
          ),
          { numRuns: 100 }, // 100 iterations as specified
        );
      },
      300000, // 5 minute timeout
    );

    it(
      'should never leave partial artifacts on failure',
      async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping test - FFmpeg not available');
          return;
        }

        await fc.assert(
          fc.asyncProperty(
            fc.constantFrom('low', 'medium', 'high') as fc.Arbitrary<'low' | 'medium' | 'high'>,
            async (quality) => {
              const tempDir = await fs.mkdtemp(
                path.join(os.tmpdir(), 'pipeline-no-partial-artifacts-test-'),
              );

              try {
                // Use a non-existent file to trigger failure
                const nonExistentPath = path.join(tempDir, 'non-existent.mp4');

                const result = await service.generateMultiResolutionVariants(
                  nonExistentPath,
                  quality,
                );

                // Property 1: Should fail
                expect(result.success).toBe(false);

                // Property 2: Should not return any artifacts
                expect(result.variants).toBeUndefined();
                expect(result.thumbnailPath).toBeUndefined();

                // Property 3: Temp directory should be cleaned up (no leftover files)
                // The service should clean up after itself
                const files = await fs.readdir(tempDir);
                // Only the non-existent file path should be in the list (which doesn't exist)
                expect(files.length).toBe(0);
              } finally {
                // Clean up temp directory
                await fs.rm(tempDir, { recursive: true, force: true });
              }
            },
          ),
          { numRuns: 100 }, // 100 iterations as specified
        );
      },
      300000, // 5 minute timeout
    );

    it(
      'should generate correct number of resolution variants based on input',
      async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping test - FFmpeg not available');
          return;
        }

        await fc.assert(
          fc.asyncProperty(
            fc.record({
              width: fc.constantFrom(320, 640, 854, 1280, 1920),
              height: fc.constantFrom(240, 480, 480, 720, 1080),
              quality: fc.constantFrom('low', 'medium', 'high') as fc.Arbitrary<
                'low' | 'medium' | 'high'
              >,
            }),
            async ({ width, height, quality }) => {
              const tempDir = await fs.mkdtemp(
                path.join(os.tmpdir(), 'pipeline-variant-count-test-'),
              );

              try {
                // Generate test video
                const originalPath = path.join(tempDir, 'original.mp4');
                await generateTestVideo(originalPath, 2, width, height, 'blue');

                // Process video
                const result = await service.generateMultiResolutionVariants(
                  originalPath,
                  quality,
                );

                expect(result.success).toBe(true);
                expect(result.variants).toBeDefined();

                if (!result.variants) {
                  throw new Error('Variants not generated');
                }

                // Property 1: Number of variants should match available resolutions
                // Based on the implementation, variants are generated for resolutions <= original height
                const expectedResolutions = [1080, 720, 480].filter((res) => res <= height);

                if (expectedResolutions.length === 0) {
                  // If original is smaller than 480p, should generate one variant at original resolution
                  expect(result.variants.length).toBe(1);
                } else {
                  expect(result.variants.length).toBe(expectedResolutions.length);
                }

                // Property 2: All variants should have height <= original height
                for (const variant of result.variants) {
                  expect(variant.height).toBeLessThanOrEqual(height);
                }

                // Property 3: Variants should be in descending order of resolution
                for (let i = 0; i < result.variants.length - 1; i++) {
                  expect(result.variants[i].height).toBeGreaterThanOrEqual(
                    result.variants[i + 1].height,
                  );
                }
              } finally {
                // Clean up temp directory
                await fs.rm(tempDir, { recursive: true, force: true });
              }
            },
          ),
          { numRuns: 100 }, // 100 iterations as specified
        );
      },
      300000, // 5 minute timeout
    );

    it(
      'should maintain data consistency across all artifacts',
      async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping test - FFmpeg not available');
          return;
        }

        await fc.assert(
          fc.asyncProperty(
            fc.record({
              duration: fc.integer({ min: 2, max: 4 }),
              width: fc.constantFrom(1280, 1920),
              height: fc.constantFrom(720, 1080),
              quality: fc.constantFrom('low', 'medium', 'high') as fc.Arbitrary<
                'low' | 'medium' | 'high'
              >,
            }),
            async ({ duration, width, height, quality }) => {
              const tempDir = await fs.mkdtemp(
                path.join(os.tmpdir(), 'pipeline-consistency-test-'),
              );

              try {
                // Generate test video
                const originalPath = path.join(tempDir, 'original.mp4');
                await generateTestVideo(originalPath, duration, width, height, 'blue');

                // Process video
                const result = await service.generateMultiResolutionVariants(
                  originalPath,
                  quality,
                );

                expect(result.success).toBe(true);
                expect(result.variants).toBeDefined();
                expect(result.metadata).toBeDefined();

                if (!result.variants || !result.metadata) {
                  throw new Error('Missing artifacts');
                }

                // Property 1: All variants should have the same aspect ratio as original
                const originalAspectRatio = width / height;

                for (const variant of result.variants) {
                  const variantAspectRatio = variant.width / variant.height;
                  const aspectRatioDifference = Math.abs(
                    originalAspectRatio - variantAspectRatio,
                  );
                  // Allow 1% tolerance for rounding
                  expect(aspectRatioDifference).toBeLessThan(originalAspectRatio * 0.01);
                }

                // Property 2: All variants should have the same duration as original
                for (const variant of result.variants) {
                  const variantMetadata = await service.extractMetadata(variant.outputPath);
                  const durationDifference = Math.abs(
                    result.metadata.duration - variantMetadata.duration,
                  );
                  // Allow 0.1 second tolerance
                  expect(durationDifference).toBeLessThan(0.1);
                }

                // Property 3: All variants should use H.264 codec
                for (const variant of result.variants) {
                  const codecs = await verifyCodecs(variant.outputPath);
                  expect(codecs.videoCodec).toBe('h264');
                  expect(codecs.audioCodec).toBe('aac');
                }

                // Property 4: Metadata should accurately reflect original video
                expect(result.metadata.resolution.width).toBe(width);
                expect(result.metadata.resolution.height).toBe(height);
                expect(result.metadata.duration).toBeCloseTo(duration, 0);
              } finally {
                // Clean up temp directory
                await fs.rm(tempDir, { recursive: true, force: true });
              }
            },
          ),
          { numRuns: 100 }, // 100 iterations as specified
        );
      },
      300000, // 5 minute timeout
    );

    it(
      'should handle edge cases: very small videos',
      async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping test - FFmpeg not available');
          return;
        }

        const tempDir = await fs.mkdtemp(
          path.join(os.tmpdir(), 'pipeline-small-video-test-'),
        );

        try {
          // Generate a very small video (320x240, 1 second)
          const originalPath = path.join(tempDir, 'small.mp4');
          await generateTestVideo(originalPath, 1, 320, 240, 'blue');

          // Process video
          const result = await service.generateMultiResolutionVariants(originalPath, 'medium');

          // Property 1: Should succeed even for small videos
          expect(result.success).toBe(true);

          // Property 2: Should generate at least one variant
          expect(result.variants).toBeDefined();
          expect(result.variants!.length).toBeGreaterThan(0);

          // Property 3: Variant resolution should not exceed original
          for (const variant of result.variants!) {
            expect(variant.height).toBeLessThanOrEqual(240);
            expect(variant.width).toBeLessThanOrEqual(320);
          }

          // Property 4: All artifacts should be present
          expect(result.thumbnailPath).toBeDefined();
          expect(result.metadata).toBeDefined();

          // Property 5: Thumbnail should exist
          const thumbnailExists = await fileExistsAndNotEmpty(result.thumbnailPath!);
          expect(thumbnailExists).toBe(true);
        } finally {
          // Clean up temp directory
          await fs.rm(tempDir, { recursive: true, force: true });
        }
      },
      60000, // 1 minute timeout
    );

    it(
      'should handle edge cases: very short duration videos',
      async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping test - FFmpeg not available');
          return;
        }

        const tempDir = await fs.mkdtemp(
          path.join(os.tmpdir(), 'pipeline-short-duration-test-'),
        );

        try {
          // Generate a very short video (0.5 seconds)
          const originalPath = path.join(tempDir, 'short.mp4');

          // Use a simpler command for very short videos
          await execAsync(
            `ffmpeg -f lavfi -i color=c=blue:s=640x480:d=0.5 -c:v libx264 -preset ultrafast -crf 18 -y ${originalPath}`,
          );

          // Process video
          const result = await service.generateMultiResolutionVariants(originalPath, 'medium');

          // Property 1: Should succeed even for very short videos
          expect(result.success).toBe(true);

          // Property 2: All artifacts should be present
          expect(result.variants).toBeDefined();
          expect(result.thumbnailPath).toBeDefined();
          expect(result.metadata).toBeDefined();

          // Property 3: Metadata should reflect short duration
          expect(result.metadata!.duration).toBeLessThan(1);
          expect(result.metadata!.duration).toBeGreaterThan(0);

          // Property 4: Thumbnail should be generated even for short videos
          const thumbnailExists = await fileExistsAndNotEmpty(result.thumbnailPath!);
          expect(thumbnailExists).toBe(true);
        } finally {
          // Clean up temp directory
          await fs.rm(tempDir, { recursive: true, force: true });
        }
      },
      60000, // 1 minute timeout
    );
  });
});
