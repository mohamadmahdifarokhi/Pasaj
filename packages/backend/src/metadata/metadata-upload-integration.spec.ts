import { Test, TestingModule } from '@nestjs/testing';
import { MongooseModule } from '@nestjs/mongoose';
import { MetadataExtractionService } from './metadata-extraction.service';
import { Content, ContentSchema } from '../schemas/content.schema';
import { Model, Types } from 'mongoose';
import { getModelToken } from '@nestjs/mongoose';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Metadata Upload Integration Tests
 *
 * Tests for Task 5.5: Create metadata extraction service
 *
 * Requirements:
 * - Extract video duration, resolution, codec
 * - Calculate file size and format
 * - Store metadata in Content model
 * - Validates Requirement 3.5: Create Content_Item within 10 seconds
 *
 * This test suite verifies that metadata extraction is properly integrated
 * into the upload and processing pipeline.
 */
describe('Metadata Upload Integration Tests (Task 5.5)', () => {
  let service: MetadataExtractionService;
  let contentModel: Model<any>;
  let tempDir: string;
  let ffmpegAvailable: boolean;

  beforeAll(async () => {
    // Check if FFmpeg is available
    try {
      await execAsync('ffmpeg -version');
      ffmpegAvailable = true;
    } catch {
      ffmpegAvailable = false;
      console.warn('FFmpeg not available, skipping integration tests');
    }
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot('mongodb://localhost:27017/pasaj-test'),
        MongooseModule.forFeature([{ name: Content.name, schema: ContentSchema }]),
      ],
      providers: [MetadataExtractionService],
    }).compile();

    service = module.get<MetadataExtractionService>(MetadataExtractionService);
    contentModel = module.get<Model<any>>(getModelToken(Content.name));

    // Create temporary directory for test files
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'metadata-upload-integration-'));
  });

  afterEach(async () => {
    // Clean up test data
    await contentModel.deleteMany({});

    // Clean up temporary directory
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      console.warn(`Failed to clean up temp directory: ${error}`);
    }
  });

  describe('Task 5.5: Video Metadata Extraction', () => {
    it('should extract video duration, resolution, and codec', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      // Create a test video
      const videoPath = path.join(tempDir, 'test-video.mp4');
      await createTestVideo(videoPath, 1920, 1080, 5);

      // Extract metadata
      const metadata = await service.extractVideoMetadata(videoPath);

      // Verify all required metadata is extracted
      expect(metadata.duration).toBeDefined();
      expect(metadata.duration).toBeGreaterThan(0);
      expect(metadata.resolution).toBeDefined();
      expect(metadata.resolution.width).toBe(1920);
      expect(metadata.resolution.height).toBe(1080);
      expect(metadata.codec).toBeDefined();
      expect(metadata.codec).toBe('h264');
      expect(metadata.size).toBeDefined();
      expect(metadata.size).toBeGreaterThan(0);
      expect(metadata.format).toBeDefined();
    });

    it('should calculate file size accurately', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const videoPath = path.join(tempDir, 'test-video.mp4');
      await createTestVideo(videoPath, 1280, 720, 3);

      // Get actual file size
      const stats = await fs.stat(videoPath);
      const actualSize = stats.size;

      // Extract metadata
      const metadata = await service.extractVideoMetadata(videoPath);

      // Verify file size matches
      expect(metadata.size).toBe(actualSize);
    });

    it('should extract format information', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const videoPath = path.join(tempDir, 'test-video.mp4');
      await createTestVideo(videoPath, 1280, 720, 2);

      const metadata = await service.extractVideoMetadata(videoPath);

      // Verify format is extracted
      expect(metadata.format).toBeDefined();
      expect(metadata.format).toContain('mp4');
    });

    it('should extract additional metadata (bitrate, framerate, audio)', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const videoPath = path.join(tempDir, 'test-video.mp4');
      await createTestVideo(videoPath, 1920, 1080, 3);

      const metadata = await service.extractVideoMetadata(videoPath);

      // Verify optional metadata is extracted
      expect(metadata.bitrate).toBeDefined();
      expect(metadata.frameRate).toBeDefined();
      expect(metadata.audioCodec).toBeDefined();
    });
  });

  describe('Task 5.5: Image Metadata Extraction', () => {
    it('should extract image resolution and format', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const imagePath = path.join(tempDir, 'test-image.jpg');
      await createTestImage(imagePath, 1920, 1080, 'jpg');

      const metadata = await service.extractImageMetadata(imagePath);

      // Verify required metadata is extracted
      expect(metadata.resolution).toBeDefined();
      expect(metadata.resolution.width).toBe(1920);
      expect(metadata.resolution.height).toBe(1080);
      expect(metadata.format).toBe('jpeg');
      expect(metadata.size).toBeDefined();
      expect(metadata.size).toBeGreaterThan(0);
    });

    it('should calculate image file size accurately', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const imagePath = path.join(tempDir, 'test-image.png');
      await createTestImage(imagePath, 1280, 720, 'png');

      // Get actual file size
      const stats = await fs.stat(imagePath);
      const actualSize = stats.size;

      // Extract metadata
      const metadata = await service.extractImageMetadata(imagePath);

      // Verify file size matches
      expect(metadata.size).toBe(actualSize);
    });

    it('should handle different image formats', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const formats: Array<{ ext: 'jpg' | 'png'; expected: string }> = [
        { ext: 'jpg', expected: 'jpeg' },
        { ext: 'png', expected: 'png' },
      ];

      for (const { ext, expected } of formats) {
        const imagePath = path.join(tempDir, `test-image.${ext}`);
        await createTestImage(imagePath, 800, 600, ext);

        const metadata = await service.extractImageMetadata(imagePath);

        expect(metadata.format).toBe(expected);
      }
    });
  });

  describe('Task 5.5: Store Metadata in Content Model', () => {
    it('should store video metadata in Content model', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const videoPath = path.join(tempDir, 'test-video.mp4');
      await createTestVideo(videoPath, 1920, 1080, 5);

      // Extract metadata
      const metadata = await service.extractVideoMetadata(videoPath);

      // Create Content document with extracted metadata
      const content = await contentModel.create({
        userId: new Types.ObjectId(),
        type: 'video',
        title: 'Test Video',
        description: 'Test video for metadata storage',
        source: 'upload',
        media: {
          original: {
            url: 'https://cdn.pasaj.ir/test-video.mp4',
            cdnUrl: 'https://cdn.pasaj.ir/test-video.mp4',
            size: metadata.size,
          },
          processed: [],
          thumbnail: 'https://cdn.pasaj.ir/test-video-thumb.jpg',
        },
        metadata: {
          duration: metadata.duration,
          resolution: metadata.resolution,
          size: metadata.size,
          format: metadata.format,
          codec: metadata.codec,
        },
        products: [],
        tags: [],
        status: 'ready',
        visibility: 'public',
        analytics: {
          views: 0,
          uniqueViews: 0,
        },
      });

      // Verify content was created with correct metadata
      expect(content).toBeDefined();
      expect(content.metadata.duration).toBe(metadata.duration);
      expect(content.metadata.resolution.width).toBe(1920);
      expect(content.metadata.resolution.height).toBe(1080);
      expect(content.metadata.codec).toBe('h264');
      expect(content.metadata.size).toBe(metadata.size);
      expect(content.metadata.format).toBeDefined();

      // Verify we can retrieve the content with metadata
      const retrieved = await contentModel.findById(content._id);
      expect(retrieved).toBeDefined();
      expect(retrieved.metadata.duration).toBe(metadata.duration);
      expect(retrieved.metadata.resolution.width).toBe(1920);
      expect(retrieved.metadata.resolution.height).toBe(1080);
    });

    it('should store image metadata in Content model', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const imagePath = path.join(tempDir, 'test-image.jpg');
      await createTestImage(imagePath, 1920, 1080, 'jpg');

      // Extract metadata
      const metadata = await service.extractImageMetadata(imagePath);

      // Create Content document with extracted metadata
      const content = await contentModel.create({
        userId: new Types.ObjectId(),
        type: 'image',
        title: 'Test Image',
        description: 'Test image for metadata storage',
        source: 'upload',
        media: {
          original: {
            url: 'https://cdn.pasaj.ir/test-image.jpg',
            cdnUrl: 'https://cdn.pasaj.ir/test-image.jpg',
            size: metadata.size,
          },
          processed: [],
          thumbnail: 'https://cdn.pasaj.ir/test-image-thumb.jpg',
        },
        metadata: {
          resolution: metadata.resolution,
          size: metadata.size,
          format: metadata.format,
        },
        products: [],
        tags: [],
        status: 'ready',
        visibility: 'public',
        analytics: {
          views: 0,
          uniqueViews: 0,
        },
      });

      // Verify content was created with correct metadata
      expect(content).toBeDefined();
      expect(content.metadata.resolution.width).toBe(1920);
      expect(content.metadata.resolution.height).toBe(1080);
      expect(content.metadata.format).toBe('jpeg');
      expect(content.metadata.size).toBe(metadata.size);

      // Verify we can retrieve the content with metadata
      const retrieved = await contentModel.findById(content._id);
      expect(retrieved).toBeDefined();
      expect(retrieved.metadata.resolution.width).toBe(1920);
      expect(retrieved.metadata.resolution.height).toBe(1080);
    });

    it('should update existing Content with extracted metadata', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      // Create content with placeholder metadata (simulating upload completion)
      const content = await contentModel.create({
        userId: new Types.ObjectId(),
        type: 'video',
        title: 'Test Video',
        source: 'upload',
        media: {
          original: {
            url: 'https://cdn.pasaj.ir/test-video.mp4',
            cdnUrl: 'https://cdn.pasaj.ir/test-video.mp4',
            size: 1000000,
          },
          processed: [],
          thumbnail: 'https://cdn.pasaj.ir/test-video-thumb.jpg',
        },
        metadata: {
          resolution: { width: 0, height: 0 }, // Placeholder
          size: 1000000,
          format: 'unknown',
        },
        products: [],
        tags: [],
        status: 'processing',
        visibility: 'public',
        analytics: {
          views: 0,
          uniqueViews: 0,
        },
      });

      // Extract metadata from actual file
      const videoPath = path.join(tempDir, 'test-video.mp4');
      await createTestVideo(videoPath, 1920, 1080, 5);
      const metadata = await service.extractVideoMetadata(videoPath);

      // Update content with extracted metadata
      content.metadata = {
        duration: metadata.duration,
        resolution: metadata.resolution,
        size: metadata.size,
        format: metadata.format,
        codec: metadata.codec,
      };
      content.status = 'ready';
      await content.save();

      // Verify metadata was updated
      const updated = await contentModel.findById(content._id);
      expect(updated.metadata.resolution.width).toBe(1920);
      expect(updated.metadata.resolution.height).toBe(1080);
      expect(updated.metadata.duration).toBeGreaterThan(0);
      expect(updated.metadata.codec).toBe('h264');
      expect(updated.status).toBe('ready');
    });
  });

  describe('Requirement 3.5: Create Content_Item within 10 seconds', () => {
    it('should extract metadata and create content within 10 seconds', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const videoPath = path.join(tempDir, 'test-quick.mp4');
      await createTestVideo(videoPath, 1280, 720, 3);

      const startTime = Date.now();

      // Extract metadata
      const metadata = await service.extractVideoMetadata(videoPath);

      // Create content
      const content = await contentModel.create({
        userId: new Types.ObjectId(),
        type: 'video',
        title: 'Quick Test Video',
        source: 'upload',
        media: {
          original: {
            url: 'https://cdn.pasaj.ir/test-quick.mp4',
            cdnUrl: 'https://cdn.pasaj.ir/test-quick.mp4',
            size: metadata.size,
          },
          processed: [],
          thumbnail: 'https://cdn.pasaj.ir/test-quick-thumb.jpg',
        },
        metadata: {
          duration: metadata.duration,
          resolution: metadata.resolution,
          size: metadata.size,
          format: metadata.format,
          codec: metadata.codec,
        },
        products: [],
        tags: [],
        status: 'processing',
        visibility: 'public',
        analytics: {
          views: 0,
          uniqueViews: 0,
        },
      });

      const endTime = Date.now();
      const elapsedTime = (endTime - startTime) / 1000;

      // Requirement 3.5: Should complete within 10 seconds
      expect(elapsedTime).toBeLessThan(10);
      expect(content).toBeDefined();
      expect(content.metadata.duration).toBeGreaterThan(0);
      expect(content.metadata.resolution.width).toBe(1280);
      expect(content.metadata.resolution.height).toBe(720);
    });

    it('should extract image metadata and create content within 10 seconds', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const imagePath = path.join(tempDir, 'test-quick.jpg');
      await createTestImage(imagePath, 1920, 1080, 'jpg');

      const startTime = Date.now();

      // Extract metadata
      const metadata = await service.extractImageMetadata(imagePath);

      // Create content
      const content = await contentModel.create({
        userId: new Types.ObjectId(),
        type: 'image',
        title: 'Quick Test Image',
        source: 'upload',
        media: {
          original: {
            url: 'https://cdn.pasaj.ir/test-quick.jpg',
            cdnUrl: 'https://cdn.pasaj.ir/test-quick.jpg',
            size: metadata.size,
          },
          processed: [],
          thumbnail: 'https://cdn.pasaj.ir/test-quick-thumb.jpg',
        },
        metadata: {
          resolution: metadata.resolution,
          size: metadata.size,
          format: metadata.format,
        },
        products: [],
        tags: [],
        status: 'ready',
        visibility: 'public',
        analytics: {
          views: 0,
          uniqueViews: 0,
        },
      });

      const endTime = Date.now();
      const elapsedTime = (endTime - startTime) / 1000;

      // Requirement 3.5: Should complete within 10 seconds
      expect(elapsedTime).toBeLessThan(10);
      expect(content).toBeDefined();
      expect(content.metadata.resolution.width).toBe(1920);
      expect(content.metadata.resolution.height).toBe(1080);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle corrupted video files gracefully', async () => {
      const corruptedPath = path.join(tempDir, 'corrupted.mp4');
      await fs.writeFile(corruptedPath, 'This is not a valid video file');

      await expect(service.extractVideoMetadata(corruptedPath)).rejects.toThrow();
    });

    it('should handle non-existent files gracefully', async () => {
      const nonExistentPath = path.join(tempDir, 'non-existent.mp4');

      await expect(service.extractVideoMetadata(nonExistentPath)).rejects.toThrow();
    });

    it('should handle very small videos', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const videoPath = path.join(tempDir, 'tiny-video.mp4');
      await createTestVideo(videoPath, 320, 240, 1);

      const metadata = await service.extractVideoMetadata(videoPath);

      expect(metadata.resolution.width).toBe(320);
      expect(metadata.resolution.height).toBe(240);
      expect(metadata.duration).toBeGreaterThan(0);
    });

    it('should handle very large resolutions', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const videoPath = path.join(tempDir, '4k-video.mp4');
      await createTestVideo(videoPath, 3840, 2160, 2);

      const metadata = await service.extractVideoMetadata(videoPath);

      expect(metadata.resolution.width).toBe(3840);
      expect(metadata.resolution.height).toBe(2160);
      expect(metadata.duration).toBeGreaterThan(0);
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
