import { Test, TestingModule } from '@nestjs/testing';
import { MongooseModule } from '@nestjs/mongoose';
import { MetadataExtractionService } from './metadata-extraction.service';
import { Content, ContentSchema } from '../schemas/content.schema';
import { Model } from 'mongoose';
import { getModelToken } from '@nestjs/mongoose';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

describe('Metadata Integration Tests', () => {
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
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'metadata-integration-'));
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

  describe('Video Metadata Extraction and Storage', () => {
    it('should extract video metadata and store in Content model', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      // Create a test video
      const videoPath = path.join(tempDir, 'test-video.mp4');
      await createTestVideo(videoPath, 1920, 1080, 5);

      // Extract metadata
      const metadata = await service.extractVideoMetadata(videoPath);

      // Create Content document with extracted metadata
      const content = await contentModel.create({
        userId: '507f1f77bcf86cd799439011',
        type: 'video',
        title: 'Test Video',
        description: 'Test video for metadata extraction',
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
      expect(content.metadata.duration).toBeGreaterThan(0);
      expect(content.metadata.resolution.width).toBe(1920);
      expect(content.metadata.resolution.height).toBe(1080);
      expect(content.metadata.codec).toBe('h264');
      expect(content.metadata.size).toBeGreaterThan(0);

      // Verify we can retrieve the content
      const retrieved = await contentModel.findById(content._id);
      expect(retrieved).toBeDefined();
      expect(retrieved.metadata.duration).toBe(metadata.duration);
      expect(retrieved.metadata.resolution.width).toBe(1920);
      expect(retrieved.metadata.resolution.height).toBe(1080);
    });

    it('should handle multiple video resolutions', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const testCases = [
        { width: 1920, height: 1080, name: '1080p' },
        { width: 1280, height: 720, name: '720p' },
        { width: 854, height: 480, name: '480p' },
      ];

      for (const testCase of testCases) {
        const videoPath = path.join(tempDir, `test-${testCase.name}.mp4`);
        await createTestVideo(videoPath, testCase.width, testCase.height, 2);

        const metadata = await service.extractVideoMetadata(videoPath);

        const content = await contentModel.create({
          userId: '507f1f77bcf86cd799439011',
          type: 'video',
          title: `Test Video ${testCase.name}`,
          source: 'upload',
          media: {
            original: {
              url: `https://cdn.pasaj.ir/test-${testCase.name}.mp4`,
              cdnUrl: `https://cdn.pasaj.ir/test-${testCase.name}.mp4`,
              size: metadata.size,
            },
            processed: [],
            thumbnail: `https://cdn.pasaj.ir/test-${testCase.name}-thumb.jpg`,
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

        expect(content.metadata.resolution.width).toBe(testCase.width);
        expect(content.metadata.resolution.height).toBe(testCase.height);
      }
    });
  });

  describe('Image Metadata Extraction and Storage', () => {
    it('should extract image metadata and store in Content model', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      // Create a test image
      const imagePath = path.join(tempDir, 'test-image.jpg');
      await createTestImage(imagePath, 1920, 1080, 'jpg');

      // Extract metadata
      const metadata = await service.extractImageMetadata(imagePath);

      // Create Content document with extracted metadata
      const content = await contentModel.create({
        userId: '507f1f77bcf86cd799439011',
        type: 'image',
        title: 'Test Image',
        description: 'Test image for metadata extraction',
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
      expect(content.metadata.size).toBeGreaterThan(0);

      // Verify we can retrieve the content
      const retrieved = await contentModel.findById(content._id);
      expect(retrieved).toBeDefined();
      expect(retrieved.metadata.resolution.width).toBe(1920);
      expect(retrieved.metadata.resolution.height).toBe(1080);
    });

    it('should handle different image formats', async () => {
      if (!ffmpegAvailable) {
        console.log('Skipping test: FFmpeg not available');
        return;
      }

      const formats: Array<'jpg' | 'png'> = ['jpg', 'png'];

      for (const format of formats) {
        const imagePath = path.join(tempDir, `test-image.${format}`);
        await createTestImage(imagePath, 1280, 720, format);

        const metadata = await service.extractImageMetadata(imagePath);

        const content = await contentModel.create({
          userId: '507f1f77bcf86cd799439011',
          type: 'image',
          title: `Test Image ${format.toUpperCase()}`,
          source: 'upload',
          media: {
            original: {
              url: `https://cdn.pasaj.ir/test-image.${format}`,
              cdnUrl: `https://cdn.pasaj.ir/test-image.${format}`,
              size: metadata.size,
            },
            processed: [],
            thumbnail: `https://cdn.pasaj.ir/test-image-thumb.jpg`,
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

        expect(content.metadata.format).toBe(format === 'jpg' ? 'jpeg' : 'png');
      }
    });
  });

  describe('Requirement 3.5: Content Creation Within 10 Seconds', () => {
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
        userId: '507f1f77bcf86cd799439011',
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
