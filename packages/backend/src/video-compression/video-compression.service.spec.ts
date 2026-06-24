import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { VideoCompressionService } from './video-compression.service';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

describe('VideoCompressionService', () => {
  let service: VideoCompressionService;
  let mockQueue: any;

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

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('queueCompression', () => {
    it('should queue a compression job', async () => {
      const job = {
        contentId: 'test-content-id',
        inputUrl: 'https://example.com/video.mp4',
        quality: 'medium' as const,
        userId: 'test-user-id',
      };

      const jobId = await service.queueCompression(job);

      expect(mockQueue.add).toHaveBeenCalledWith(job, {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      });
      expect(jobId).toBe('test-job-id');
    });
  });

  describe('getQualitySettings', () => {
    it('should return correct settings for low quality', () => {
      const settings = (service as any).getQualitySettings('low');
      expect(settings).toEqual({
        crf: 28,
        preset: 'medium',
        scale: 720,
        audioBitrate: '96k',
      });
    });

    it('should return correct settings for medium quality', () => {
      const settings = (service as any).getQualitySettings('medium');
      expect(settings).toEqual({
        crf: 25,
        preset: 'medium',
        audioBitrate: '128k',
      });
    });

    it('should return correct settings for high quality', () => {
      const settings = (service as any).getQualitySettings('high');
      expect(settings).toEqual({
        crf: 22,
        preset: 'slow',
        audioBitrate: '128k',
      });
    });
  });

  describe('extractMetadata', () => {
    it('should extract metadata from video file', async () => {
      // This test requires FFmpeg to be installed
      // Skip if FFmpeg is not available
      try {
        const { exec } = require('child_process');
        const { promisify } = require('util');
        const execAsync = promisify(exec);
        await execAsync('ffmpeg -version');
      } catch (error) {
        console.log('FFmpeg not available, skipping metadata extraction test');
        return;
      }

      // Create a test video file (1 second black video)
      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-test-'));
      const testVideoPath = path.join(tempDir, 'test.mp4');

      try {
        const { exec } = require('child_process');
        const { promisify } = require('util');
        const execAsync = promisify(exec);

        // Generate a simple test video
        await execAsync(
          `ffmpeg -f lavfi -i color=c=black:s=320x240:d=1 -c:v libx264 -y ${testVideoPath}`,
        );

        const metadata = await service.extractMetadata(testVideoPath);

        expect(metadata).toHaveProperty('duration');
        expect(metadata).toHaveProperty('resolution');
        expect(metadata).toHaveProperty('size');
        expect(metadata).toHaveProperty('codec');
        expect(metadata.resolution.width).toBe(320);
        expect(metadata.resolution.height).toBe(240);
        expect(metadata.codec).toBe('h264');
      } finally {
        // Clean up
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });
  });

  describe('cleanupTempFiles', () => {
    it('should clean up temporary directory', async () => {
      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cleanup-test-'));
      const testFile = path.join(tempDir, 'test.txt');
      await fs.writeFile(testFile, 'test content');

      await service.cleanupTempFiles(tempDir);

      // Verify directory is deleted
      await expect(fs.access(tempDir)).rejects.toThrow();
    });

    it('should not throw if directory does not exist', async () => {
      const nonExistentDir = path.join(os.tmpdir(), 'non-existent-dir-12345');
      await expect(service.cleanupTempFiles(nonExistentDir)).resolves.not.toThrow();
    });
  });
});
