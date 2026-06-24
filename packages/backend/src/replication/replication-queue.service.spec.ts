import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { getQueueToken } from '@nestjs/bull';
import { ReplicationQueueService } from './replication-queue.service';
import { ReplicationRecord } from './schemas/replication-record.schema';
import { AddReplicationJobOptions } from './replication.types';

describe('ReplicationQueueService', () => {
  let service: ReplicationQueueService;
  let mockQueue: any;
  let mockModel: any;

  const mockJob = {
    id: 'job-123',
    data: {},
  };

  beforeEach(async () => {
    mockQueue = {
      add: vi.fn().mockResolvedValue(mockJob),
      getWaitingCount: vi.fn().mockResolvedValue(5),
      getActiveCount: vi.fn().mockResolvedValue(2),
      getCompletedCount: vi.fn().mockResolvedValue(100),
      getFailedCount: vi.fn().mockResolvedValue(3),
      getDelayedCount: vi.fn().mockResolvedValue(1),
    };

    mockModel = {
      findOneAndUpdate: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue({
          _id: 'record-123',
          contentId: 'content-123',
          attempts: 0,
        }),
      }),
      findOne: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
      find: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValue([]),
      }),
      updateOne: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
      }),
      countDocuments: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(0),
      }),
    };

    // Make findOneAndUpdate return the value directly (not via .exec())
    mockModel.findOneAndUpdate = vi.fn().mockResolvedValue({
      _id: 'record-123',
      contentId: 'content-123',
      attempts: 0,
    });

    mockModel.updateOne = vi.fn().mockResolvedValue({ modifiedCount: 1 });

    mockModel.find = vi.fn().mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue([]),
    });

    mockModel.countDocuments = vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue(0),
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReplicationQueueService,
        {
          provide: getQueueToken('content-replication'),
          useValue: mockQueue,
        },
        {
          provide: getModelToken(ReplicationRecord.name),
          useValue: mockModel,
        },
      ],
    }).compile();

    service = module.get<ReplicationQueueService>(ReplicationQueueService);
  });

  describe('addToQueue', () => {
    const baseOptions: AddReplicationJobOptions = {
      contentId: '507f1f77bcf86cd799439011',
      userId: '507f1f77bcf86cd799439012',
      direction: 'iran_to_foreign',
      sourceFileUrl: 'https://cdn.example.com/video.mp4',
      fileName: 'video.mp4',
      contentType: 'video/mp4',
      checksumSha256: 'abc123def456',
      fileSize: 1024 * 1024 * 10, // 10MB
    };

    it('should add a job to the queue and create a replication record', async () => {
      const jobId = await service.addToQueue(baseOptions);

      expect(jobId).toBe('job-123');
      expect(mockModel.findOneAndUpdate).toHaveBeenCalled();
      expect(mockQueue.add).toHaveBeenCalledWith(
        'replicate-content',
        expect.objectContaining({
          contentId: baseOptions.contentId,
          direction: 'iran_to_foreign',
        }),
        expect.objectContaining({
          priority: expect.any(Number),
          attempts: 5,
          backoff: expect.objectContaining({
            type: 'exponential',
          }),
        }),
      );
    });

    it('should assign critical priority to new small content', async () => {
      const options: AddReplicationJobOptions = {
        ...baseOptions,
        isNewContent: true,
        fileSize: 1024 * 1024 * 5, // 5MB (small)
      };

      await service.addToQueue(options);

      expect(mockQueue.add).toHaveBeenCalledWith(
        'replicate-content',
        expect.objectContaining({
          priority: 'critical',
          isNewContent: true,
        }),
        expect.objectContaining({
          priority: 1, // critical = 1
        }),
      );
    });

    it('should assign high priority to new large content', async () => {
      const options: AddReplicationJobOptions = {
        ...baseOptions,
        isNewContent: true,
        fileSize: 1024 * 1024 * 100, // 100MB (large)
      };

      await service.addToQueue(options);

      expect(mockQueue.add).toHaveBeenCalledWith(
        'replicate-content',
        expect.objectContaining({
          priority: 'high',
          isNewContent: true,
        }),
        expect.objectContaining({
          priority: 2, // high = 2
        }),
      );
    });

    it('should assign normal priority to historical small content', async () => {
      const options: AddReplicationJobOptions = {
        ...baseOptions,
        isNewContent: false,
        fileSize: 1024 * 1024 * 5, // 5MB (small)
      };

      await service.addToQueue(options);

      expect(mockQueue.add).toHaveBeenCalledWith(
        'replicate-content',
        expect.objectContaining({
          priority: 'normal',
          isNewContent: false,
        }),
        expect.objectContaining({
          priority: 3, // normal = 3
        }),
      );
    });

    it('should assign low priority to historical large content', async () => {
      const options: AddReplicationJobOptions = {
        ...baseOptions,
        isNewContent: false,
        fileSize: 1024 * 1024 * 100, // 100MB (large)
      };

      await service.addToQueue(options);

      expect(mockQueue.add).toHaveBeenCalledWith(
        'replicate-content',
        expect.objectContaining({
          priority: 'low',
          isNewContent: false,
        }),
        expect.objectContaining({
          priority: 4, // low = 4
        }),
      );
    });

    it('should treat content without a date as new', async () => {
      const options: AddReplicationJobOptions = {
        ...baseOptions,
        fileSize: 1024 * 1024 * 5, // 5MB
        // No contentCreatedAt or isNewContent
      };

      await service.addToQueue(options);

      expect(mockQueue.add).toHaveBeenCalledWith(
        'replicate-content',
        expect.objectContaining({
          isNewContent: true,
          priority: 'critical',
        }),
        expect.any(Object),
      );
    });

    it('should use unique jobId based on contentId and direction', async () => {
      await service.addToQueue(baseOptions);

      expect(mockQueue.add).toHaveBeenCalledWith(
        'replicate-content',
        expect.any(Object),
        expect.objectContaining({
          jobId: `replication-${baseOptions.contentId}-iran_to_foreign`,
        }),
      );
    });

    it('should include metadata in the job data', async () => {
      const options: AddReplicationJobOptions = {
        ...baseOptions,
        metadata: {
          title: 'Test Video',
          type: 'video',
          originalSource: 'upload',
        },
      };

      await service.addToQueue(options);

      expect(mockQueue.add).toHaveBeenCalledWith(
        'replicate-content',
        expect.objectContaining({
          metadata: {
            title: 'Test Video',
            type: 'video',
            originalSource: 'upload',
          },
        }),
        expect.any(Object),
      );
    });
  });

  describe('updateStatus', () => {
    it('should update status to completed with details', async () => {
      await service.updateStatus(
        '507f1f77bcf86cd799439011',
        'iran_to_foreign',
        'completed',
        {
          destinationUrl: 'https://cdn.bunny.net/video.mp4',
          checksumVerified: true,
          processingTimeMs: 5000,
        },
      );

      expect(mockModel.updateOne).toHaveBeenCalledWith(
        expect.objectContaining({
          direction: 'iran_to_foreign',
        }),
        expect.objectContaining({
          $set: expect.objectContaining({
            status: 'completed',
            completedAt: expect.any(Date),
            destinationUrl: 'https://cdn.bunny.net/video.mp4',
            checksumVerified: true,
            processingTimeMs: 5000,
          }),
        }),
      );
    });

    it('should update status to failed with error', async () => {
      await service.updateStatus(
        '507f1f77bcf86cd799439011',
        'foreign_to_iran',
        'failed',
        { error: 'Network timeout' },
      );

      expect(mockModel.updateOne).toHaveBeenCalledWith(
        expect.objectContaining({
          direction: 'foreign_to_iran',
        }),
        expect.objectContaining({
          $set: expect.objectContaining({
            status: 'failed',
            error: 'Network timeout',
          }),
          $push: expect.objectContaining({
            errorHistory: expect.stringContaining('Network timeout'),
          }),
        }),
      );
    });
  });

  describe('getContentReplicationStatus', () => {
    it('should return status for both directions', async () => {
      mockModel.find = vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([
          {
            direction: 'iran_to_foreign',
            status: 'completed',
            completedAt: new Date('2024-01-01'),
            attempts: 1,
          },
          {
            direction: 'foreign_to_iran',
            status: 'pending',
            attempts: 0,
          },
        ]),
      });

      const status = await service.getContentReplicationStatus('507f1f77bcf86cd799439011');

      expect(status.contentId).toBe('507f1f77bcf86cd799439011');
      expect(status.iranToForeign.status).toBe('completed');
      expect(status.iranToForeign.attempts).toBe(1);
      expect(status.foreignToIran.status).toBe('pending');
      expect(status.foreignToIran.attempts).toBe(0);
    });

    it('should return pending status when no records exist', async () => {
      mockModel.find = vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([]),
      });

      const status = await service.getContentReplicationStatus('507f1f77bcf86cd799439011');

      expect(status.iranToForeign.status).toBe('pending');
      expect(status.foreignToIran.status).toBe('pending');
    });
  });

  describe('getQueueStats', () => {
    it('should return queue statistics', async () => {
      const stats = await service.getQueueStats();

      expect(stats).toEqual({
        waiting: 5,
        active: 2,
        completed: 100,
        failed: 3,
        delayed: 1,
        totalProcessed: 103,
      });
    });
  });

  describe('getQueueLength', () => {
    it('should return total waiting + delayed count', async () => {
      const length = await service.getQueueLength();

      expect(length).toBe(6); // 5 waiting + 1 delayed
    });
  });

  describe('retryFailed', () => {
    it('should return false when no failed record exists', async () => {
      mockModel.findOne = vi.fn().mockResolvedValue(null);

      const result = await service.retryFailed('507f1f77bcf86cd799439011', 'iran_to_foreign');

      expect(result).toBe(false);
    });

    it('should return false when max attempts exceeded', async () => {
      mockModel.findOne = vi.fn().mockResolvedValue({
        contentId: { toString: () => '507f1f77bcf86cd799439011' },
        userId: { toString: () => '507f1f77bcf86cd799439012' },
        direction: 'iran_to_foreign',
        attempts: 5,
        maxAttempts: 5,
        status: 'failed',
      });

      const result = await service.retryFailed('507f1f77bcf86cd799439011', 'iran_to_foreign');

      expect(result).toBe(false);
    });

    it('should re-queue when retry is possible', async () => {
      mockModel.findOne = vi.fn().mockResolvedValue({
        contentId: { toString: () => '507f1f77bcf86cd799439011' },
        userId: { toString: () => '507f1f77bcf86cd799439012' },
        direction: 'iran_to_foreign',
        sourceFileUrl: 'https://cdn.example.com/video.mp4',
        fileName: 'video.mp4',
        contentType: 'video/mp4',
        checksumSha256: 'abc123',
        fileSize: 1024,
        isNewContent: false,
        contentCreatedAt: new Date('2024-01-01'),
        metadata: { title: 'Test' },
        attempts: 2,
        maxAttempts: 5,
        status: 'failed',
      });

      const result = await service.retryFailed('507f1f77bcf86cd799439011', 'iran_to_foreign');

      expect(result).toBe(true);
      expect(mockQueue.add).toHaveBeenCalled();
    });
  });

  describe('getPendingReplications', () => {
    it('should query for pending and retrying records sorted by priority', async () => {
      const mockRecords = [
        { contentId: '1', status: 'pending', priority: 'critical' },
        { contentId: '2', status: 'retrying', priority: 'normal' },
      ];

      const mockExec = vi.fn().mockResolvedValue(mockRecords);
      const mockLimit = vi.fn().mockReturnValue({ exec: mockExec });
      const mockSort = vi.fn().mockReturnValue({ limit: mockLimit });
      mockModel.find = vi.fn().mockReturnValue({ sort: mockSort });

      const result = await service.getPendingReplications(10);

      expect(result).toEqual(mockRecords);
      expect(mockModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          status: { $in: ['pending', 'retrying'] },
        }),
      );
      expect(mockSort).toHaveBeenCalledWith({ isNewContent: -1, priority: 1, createdAt: 1 });
      expect(mockLimit).toHaveBeenCalledWith(10);
    });
  });
});
