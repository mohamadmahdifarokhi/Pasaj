import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { getModelToken } from '@nestjs/mongoose';
import { VideoCompressionProcessor } from './video-compression.processor';
import { VideoCompressionService } from './video-compression.service';
import { CDNService } from '../cdn/cdn.service';
import { Content } from '../schemas/content.schema';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Integration Tests for Thumbnail Generation with CDN Upload (Task 5.4)
 *
 * Requirements:
 * - Store thumbnail in CDN (ArvanCloud for Iran)
 * - Update Content model to reference the thumbnail URL
 * - Integrate with existing video processing pipeline
 *
 * **Validates: Requirements 12.10**
 */
describe('VideoCompressionProcessor - Thumbnail CDN Integration (Task 5.4)', () => {
  let processor: VideoCompressionProcessor;
  let service: VideoCompressionService;
  let mockCDNService: any;
  let mockContentModel: any;
  let mockQueue: any;
  let ffmpegAvailable = false;

  beforeAll(async () => {
    // Check if FFmpeg is available
    try {
      await execAsync('ffmpeg -version');
      ffmpegAvailable = true;
    } catch (error) {
      console.log('FFmpeg not available, skipping thumbnail CDN integration tests');
    }
  });

  beforeEach(async () => {
    // Mock CDN service
    mockCDNService = {
      uploadFile: jest.fn().mockImplementation((buffer, options) => {
        return Promise.resolve({
          url: `https://cdn.example.com/${options.fileName}`,
          cdnUrl: `https://cdn.example.com/${options.fileName}`,
          key: options.fileName,
          size: buffer.length,
          etag: 'mock-etag',
        });
      }),
    };

    // Mock Content model
    const mockContentDocument = {
      _id: 'test-content-id',
      userId: 'test-user-id',
      type: 'video',
      title: 'Test Video',
      source: 'upload',
      media: {
        original: {
          url: 'https://cdn.example.com/original.mp4',
          cdnUrl: 'https://cdn.example.com/original.mp4',
          size: 1000000,
        },
        processed: [],
        thumbnail: '',
      },
      metadata: {
        resolution: { width: 1920, height: 1080 },
        size: 1000000,
        format: 'mp4',
      },
      status: 'processing',
      visibility: 'public',
      analytics: { views: 0, uniqueViews: 0 },
      products: [],
      tags: [],
      save: jest.fn().mockResolvedValue(true),
    };

    mockContentModel = {
      findById: jest.fn().mockResolvedValue(mockContentDocument),
    };

    // Mock queue
    mockQueue = {
      add: jest.fn().mockResolvedValue({ id: 'test-job-id' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VideoCompressionProcessor,
        VideoCompressionService,
        {
          provide: CDNService,
          useValue: mockCDNService,
        },
        {
          provide: getModelToken(Content.name),
          useValue: mockContentModel,
        },
        {
          provide: getQueueToken('video-compression'),
          useValue: mockQueue,
        },
      ],
    }).compile();

    processor = module.get<VideoCompressionProcessor>(VideoCompressionProcessor);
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
  ): Promise<void> {
    const ffmpegCmd = [
      'ffmpeg',
      '-f lavfi',
      `-i color=c=blue:s=${width}x${height}:d=${duration}`,
      '-c:v libx264',
      '-pix_fmt yuv420p',
      '-y',
      outputPath,
    ].join(' ');

    await execAsync(ffmpegCmd);
  }

  describe('Thumbnail CDN Upload', () => {
    it('should upload thumbnail to CDN during video processing', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-cdn-test-'));
      const videoPath = path.join(tempDir, 'test-video.mp4');

      try {
        // Create test video
        await createTestVideo(videoPath, 1920, 1080, 3);

        // Create job data
        const job: any = {
          id: 'test-job-id',
          data: {
            contentId: 'test-content-id',
            inputUrl: videoPath,
            quality: 'medium' as const,
            userId: 'test-user-id',
          },
        };

        // Process the job
        const result = await processor.handleCompression(job);

        // Verify CDN upload was called for thumbnail
        const thumbnailUploadCalls = mockCDNService.uploadFile.mock.calls.filter(
          (call: any) => call[1].fileName.includes('thumbnail.jpg')
        );

        expect(thumbnailUploadCalls.length).toBeGreaterThan(0);

        // Verify thumbnail upload options
        const thumbnailCall = thumbnailUploadCalls[0];
        expect(thumbnailCall[0]).toBeInstanceOf(Buffer); // First arg is buffer
        expect(thumbnailCall[1].contentType).toBe('image/jpeg');
        expect(thumbnailCall[1].isPublic).toBe(true);
        expect(thumbnailCall[1].fileName).toContain('thumbnail.jpg');

        // Verify result includes thumbnail URL
        expect(result.thumbnailUrl).toBeDefined();
        expect(result.thumbnailUrl).toContain('thumbnail.jpg');
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should update Content model with thumbnail URL', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-model-test-'));
      const videoPath = path.join(tempDir, 'test-video.mp4');

      try {
        // Create test video
        await createTestVideo(videoPath, 1280, 720, 3);

        // Create job data
        const job: any = {
          id: 'test-job-id',
          data: {
            contentId: 'test-content-id',
            inputUrl: videoPath,
            quality: 'medium' as const,
            userId: 'test-user-id',
          },
        };

        // Process the job
        await processor.handleCompression(job);

        // Get the content document that was updated
        const content = await mockContentModel.findById('test-content-id');

        // Verify thumbnail URL was set
        expect(content.media.thumbnail).toBeDefined();
        expect(content.media.thumbnail).toContain('thumbnail.jpg');
        expect(content.media.thumbnail).toContain('https://cdn.example.com');

        // Verify save was called
        expect(content.save).toHaveBeenCalled();
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should use correct CDN path structure for thumbnail', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-path-test-'));
      const videoPath = path.join(tempDir, 'test-video.mp4');

      try {
        // Create test video
        await createTestVideo(videoPath, 1920, 1080, 3);

        // Create job data with specific user and content IDs
        const job: any = {
          id: 'test-job-id',
          data: {
            contentId: 'content-123',
            inputUrl: videoPath,
            quality: 'medium' as const,
            userId: 'user-456',
          },
        };

        // Process the job
        await processor.handleCompression(job);

        // Verify CDN upload was called with correct path structure
        const thumbnailUploadCalls = mockCDNService.uploadFile.mock.calls.filter(
          (call: any) => call[1].fileName.includes('thumbnail.jpg')
        );

        expect(thumbnailUploadCalls.length).toBeGreaterThan(0);

        const thumbnailCall = thumbnailUploadCalls[0];
        const fileName = thumbnailCall[1].fileName;

        // Path should be: videos/{userId}/{contentId}/thumbnail.jpg
        expect(fileName).toContain('videos/user-456/content-123/thumbnail.jpg');
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should generate thumbnail alongside all video variants', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-variants-test-'));
      const videoPath = path.join(tempDir, 'test-video.mp4');

      try {
        // Create 1080p test video
        await createTestVideo(videoPath, 1920, 1080, 3);

        // Create job data
        const job: any = {
          id: 'test-job-id',
          data: {
            contentId: 'test-content-id',
            inputUrl: videoPath,
            quality: 'medium' as const,
            userId: 'test-user-id',
          },
        };

        // Process the job
        const result = await processor.handleCompression(job);

        // Verify both variants and thumbnail were uploaded
        const variantUploadCalls = mockCDNService.uploadFile.mock.calls.filter(
          (call: any) => call[1].fileName.includes('.mp4')
        );
        const thumbnailUploadCalls = mockCDNService.uploadFile.mock.calls.filter(
          (call: any) => call[1].fileName.includes('thumbnail.jpg')
        );

        // Should have uploaded multiple video variants (1080p, 720p, 480p)
        expect(variantUploadCalls.length).toBeGreaterThan(0);

        // Should have uploaded exactly one thumbnail
        expect(thumbnailUploadCalls.length).toBe(1);

        // Verify result includes both variants and thumbnail
        expect(result.variants).toBeDefined();
        expect(result.variants.length).toBeGreaterThan(0);
        expect(result.thumbnailUrl).toBeDefined();
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle CDN upload failure gracefully', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      // Mock CDN service to fail on thumbnail upload
      mockCDNService.uploadFile.mockImplementation((buffer, options) => {
        if (options.fileName.includes('thumbnail.jpg')) {
          return Promise.reject(new Error('CDN upload failed'));
        }
        return Promise.resolve({
          url: `https://cdn.example.com/${options.fileName}`,
          cdnUrl: `https://cdn.example.com/${options.fileName}`,
          key: options.fileName,
          size: buffer.length,
          etag: 'mock-etag',
        });
      });

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-error-test-'));
      const videoPath = path.join(tempDir, 'test-video.mp4');

      try {
        // Create test video
        await createTestVideo(videoPath, 1280, 720, 3);

        // Create job data
        const job: any = {
          id: 'test-job-id',
          data: {
            contentId: 'test-content-id',
            inputUrl: videoPath,
            quality: 'medium' as const,
            userId: 'test-user-id',
          },
        };

        // Process should fail due to CDN upload error
        await expect(processor.handleCompression(job)).rejects.toThrow();

        // Verify content status was updated to 'failed'
        const content = await mockContentModel.findById('test-content-id');
        expect(content.status).toBe('failed');
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });
  });

  describe('Thumbnail Quality Verification', () => {
    it('should generate 360p thumbnail regardless of video resolution', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumbnail-quality-test-'));

      try {
        // Test with different video resolutions
        const testCases = [
          { width: 3840, height: 2160, name: '4K' },
          { width: 1920, height: 1080, name: '1080p' },
          { width: 1280, height: 720, name: '720p' },
          { width: 640, height: 480, name: '480p' },
        ];

        for (const testCase of testCases) {
          const videoPath = path.join(tempDir, `video-${testCase.name}.mp4`);
          await createTestVideo(videoPath, testCase.width, testCase.height, 2);

          // Generate thumbnail
          const thumbnailPath = path.join(tempDir, `thumbnail-${testCase.name}.jpg`);
          await service.generateThumbnail(videoPath, thumbnailPath);

          // Verify thumbnail is 360p
          const ffprobeCmd = [
            'ffprobe',
            '-v error',
            '-select_streams v:0',
            '-show_entries stream=height',
            '-of json',
            thumbnailPath,
          ].join(' ');

          const { stdout } = await execAsync(ffprobeCmd);
          const probeData = JSON.parse(stdout);
          const height = parseInt(probeData.streams?.[0]?.height || 0);

          expect(height).toBe(360);
        }
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });
  });
});
