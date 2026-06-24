import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { UploadService } from './upload.service';
import { StorageService } from '../storage/storage.service';
import { SubscriptionService } from '../subscription/subscription.service';
import { StorageQuotaMonitorService } from '../subscription/storage-quota-monitor.service';
import { ContentIndexingService } from '../search/content-indexing.service';
import { FileFormatValidatorService } from './file-format-validator.service';
import { FileUploadSecurityService } from './file-upload-security.service';
import { FileQuarantineService } from './file-quarantine.service';
import { MalwareScanService } from './malware-scan.service';
import { ExifStripService } from './exif-strip.service';
import { UploadSession } from '../schemas/upload-session.schema';
import { BatchUploadSession } from '../schemas/batch-upload-session.schema';
import { User } from '../schemas/user.schema';
import { Content } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';
import { Types } from 'mongoose';

describe('UploadService - Chunk Upload', () => {
  let service: UploadService;
  let storageService: StorageService;
  let mockUploadSessionModel: any;
  let mockBatchUploadSessionModel: any;
  let mockUserModel: any;
  let mockContentModel: any;
  let mockRedisService: any;
  let mockConfigService: any;

  const mockSessionId = new Types.ObjectId().toString();
  const mockUserId = new Types.ObjectId().toString();

  beforeEach(async () => {
    // Mock models
    mockUploadSessionModel = {
      create: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      find: jest.fn(),
      deleteMany: jest.fn(),
    };

    mockBatchUploadSessionModel = {
      create: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      find: jest.fn(),
      deleteMany: jest.fn(),
    };

    mockUserModel = {
      findById: jest.fn().mockResolvedValue({ subscription: { plan: 'free' } }),
    };

    mockContentModel = {
      find: jest.fn(),
    };

    mockRedisService = {
      getJson: jest.fn(),
      setJson: jest.fn(),
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'TEMP_STORAGE_PATH') return '/tmp/test-uploads';
        if (key === 'API_BASE_URL') return 'http://localhost:3000';
        return null;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadService,
        StorageService,
        FileFormatValidatorService,
        FileUploadSecurityService,
        FileQuarantineService,
        MalwareScanService,
        ExifStripService,
        {
          provide: SubscriptionService,
          useValue: {
            updateStorageUsage: jest.fn().mockResolvedValue(undefined),
            getSubscription: jest.fn().mockResolvedValue({ plan: 'free' }),
          },
        },
        {
          provide: StorageQuotaMonitorService,
          useValue: {
            checkStorageAfterUpload: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: ContentIndexingService,
          useValue: {
            scheduleIndex: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: getModelToken(UploadSession.name),
          useValue: mockUploadSessionModel,
        },
        {
          provide: getModelToken(BatchUploadSession.name),
          useValue: mockBatchUploadSessionModel,
        },
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
        {
          provide: getModelToken(Content.name),
          useValue: mockContentModel,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<UploadService>(UploadService);
    storageService = module.get<StorageService>(StorageService);
  });

  describe('uploadChunk', () => {
    it('should successfully upload a chunk and update progress', async () => {
      const chunkIndex = 0;
      const chunkData = Buffer.from('test chunk data');
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test.mp4',
        fileSize: 10485760, // 10MB
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 2,
        chunkSize: 5242880, // 5MB
        uploadedChunks: [],
        status: 'pending',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      // Mock getSession to return the session
      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);

      // Mock the updated session after progress update
      const updatedSession = {
        ...mockSession,
        uploadedChunks: [0],
        status: 'uploading',
      };
      mockUploadSessionModel.findById.mockResolvedValueOnce(mockSession);
      mockUploadSessionModel.findById.mockResolvedValueOnce(updatedSession);
      mockRedisService.getJson.mockResolvedValueOnce(null);
      mockRedisService.getJson.mockResolvedValueOnce(updatedSession);

      const result = await service.uploadChunk(
        mockSessionId,
        chunkIndex,
        chunkData,
        mockUserId,
      );

      expect(result).toEqual({
        sessionId: mockSessionId,
        chunkIndex: 0,
        status: 'stored',
        progress: 50, // 1 out of 2 chunks
        uploadedChunks: 1,
        totalChunks: 2,
      });
    });

    it('should reject chunk upload for non-existent session', async () => {
      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(null);

      await expect(
        service.uploadChunk(mockSessionId, 0, Buffer.from('test'), mockUserId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject chunk upload for wrong user', async () => {
      const differentUserId = new Types.ObjectId().toString();
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(differentUserId),
        status: 'pending',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        toObject: jest.fn().mockReturnThis(),
      };

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);

      await expect(
        service.uploadChunk(mockSessionId, 0, Buffer.from('test'), mockUserId),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject chunk upload for completed session', async () => {
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        status: 'completed',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        toObject: jest.fn().mockReturnThis(),
      };

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);

      await expect(
        service.uploadChunk(mockSessionId, 0, Buffer.from('test'), mockUserId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject chunk upload for expired session', async () => {
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        status: 'pending',
        expiresAt: new Date(Date.now() - 1000), // Expired
        toObject: jest.fn().mockReturnThis(),
      };

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);

      await expect(
        service.uploadChunk(mockSessionId, 0, Buffer.from('test'), mockUserId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject invalid chunk index', async () => {
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        status: 'pending',
        totalChunks: 2,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        toObject: jest.fn().mockReturnThis(),
      };

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);

      await expect(
        service.uploadChunk(mockSessionId, 5, Buffer.from('test'), mockUserId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateSessionProgress', () => {
    it('should update session progress and change status to uploading', async () => {
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        uploadedChunks: [],
        status: 'pending',
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      mockUploadSessionModel.findById.mockResolvedValue(mockSession);

      await service.updateSessionProgress(mockSessionId, 0);

      expect(mockSession.uploadedChunks).toContain(0);
      expect(mockSession.status).toBe('uploading');
      expect(mockSession.save).toHaveBeenCalled();
    });

    it('should not add duplicate chunks', async () => {
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        uploadedChunks: [0, 1],
        status: 'uploading',
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      mockUploadSessionModel.findById.mockResolvedValue(mockSession);

      await service.updateSessionProgress(mockSessionId, 1);

      expect(mockSession.uploadedChunks).toEqual([0, 1]);
      expect(mockSession.save).toHaveBeenCalled();
    });
  });

  describe('isUploadComplete', () => {
    it('should return true when all chunks are uploaded', async () => {
      const mockSession = {
        totalChunks: 3,
        uploadedChunks: [0, 1, 2],
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      const result = await service.isUploadComplete(mockSessionId);

      expect(result).toBe(true);
    });

    it('should return false when not all chunks are uploaded', async () => {
      const mockSession = {
        totalChunks: 3,
        uploadedChunks: [0, 1],
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      const result = await service.isUploadComplete(mockSessionId);

      expect(result).toBe(false);
    });

    it('should return false when session not found', async () => {
      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(null);

      const result = await service.isUploadComplete(mockSessionId);

      expect(result).toBe(false);
    });
  });
});

describe('UploadService - Upload Completion', () => {
  let service: UploadService;
  let storageService: StorageService;
  let mockUploadSessionModel: any;
  let mockBatchUploadSessionModel: any;
  let mockUserModel: any;
  let mockContentModel: any;
  let mockRedisService: any;
  let mockConfigService: any;

  const mockSessionId = new Types.ObjectId().toString();
  const mockUserId = new Types.ObjectId().toString();
  const mockContentId = new Types.ObjectId().toString();

  beforeEach(async () => {
    // Mock models
    mockUploadSessionModel = {
      create: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      find: jest.fn(),
      deleteMany: jest.fn(),
    };

    mockBatchUploadSessionModel = {
      create: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      find: jest.fn(),
      deleteMany: jest.fn(),
    };

    mockUserModel = {
      findById: jest.fn().mockResolvedValue({ subscription: { plan: 'free' } }),
    };

    mockContentModel = {
      find: jest.fn(),
      create: jest.fn(),
    };

    mockRedisService = {
      getJson: jest.fn(),
      setJson: jest.fn(),
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'TEMP_STORAGE_PATH') return '/tmp/test-uploads';
        if (key === 'API_BASE_URL') return 'http://localhost:3000';
        return null;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadService,
        StorageService,
        FileFormatValidatorService,
        FileUploadSecurityService,
        FileQuarantineService,
        MalwareScanService,
        ExifStripService,
        {
          provide: SubscriptionService,
          useValue: {
            updateStorageUsage: jest.fn().mockResolvedValue(undefined),
            getSubscription: jest.fn().mockResolvedValue({ plan: 'free' }),
          },
        },
        {
          provide: StorageQuotaMonitorService,
          useValue: {
            checkStorageAfterUpload: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: ContentIndexingService,
          useValue: {
            scheduleIndex: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: getModelToken(UploadSession.name),
          useValue: mockUploadSessionModel,
        },
        {
          provide: getModelToken(BatchUploadSession.name),
          useValue: mockBatchUploadSessionModel,
        },
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
        {
          provide: getModelToken(Content.name),
          useValue: mockContentModel,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<UploadService>(UploadService);
    storageService = module.get<StorageService>(StorageService);
  });

  describe('completeUpload', () => {
    it('should successfully complete upload and create content record', async () => {
      // Arrange
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-video.mp4',
        fileSize: 1024 * 1024 * 10, // 10MB
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 3,
        uploadedChunks: [0, 1, 2],
        chunkSize: 1024 * 1024 * 5, // 5MB
        status: 'uploading',
        metadata: {
          title: 'Test Video',
          description: 'Test description',
          tags: ['test', 'video'],
          category: 'entertainment',
        },
        toObject: jest.fn().mockReturnThis(),
      };

      const mockContent = {
        _id: new Types.ObjectId(mockContentId),
        userId: new Types.ObjectId(mockUserId),
        type: 'video',
        title: 'Test Video',
        status: 'processing',
      };

      // Mock session retrieval
      mockRedisService.getJson.mockResolvedValue(mockSession);

      // Mock chunk files
      const chunk0 = Buffer.from('chunk0data');
      const chunk1 = Buffer.from('chunk1data');
      const chunk2 = Buffer.from('chunk2data');

      const fsPromises = require('fs/promises');
      jest.spyOn(fsPromises, 'readFile')
        .mockResolvedValueOnce(chunk0)
        .mockResolvedValueOnce(chunk1)
        .mockResolvedValueOnce(chunk2);

      // Mock security scan to pass (security is tested separately in file-upload-security.spec.ts)
      const fileUploadSecurityService = (service as any).fileUploadSecurityService;
      jest.spyOn(fileUploadSecurityService, 'isFileHashQuarantined').mockReturnValue(false);
      jest.spyOn(fileUploadSecurityService, 'performFullSecurityScan').mockResolvedValue({
        valid: true,
        processedBuffer: Buffer.concat([chunk0, chunk1, chunk2]),
        sanitizedFilename: 'test-video.mp4',
        storageFilename: 'uuid-test.mp4',
        detectedMimeType: 'video/mp4',
        malwareScanPerformed: true,
        exifStripped: false,
      });

      // Mock content creation
      mockContentModel.create.mockResolvedValue(mockContent);

      // Mock session update
      mockUploadSessionModel.findByIdAndUpdate.mockResolvedValue({
        ...mockSession,
        status: 'completed',
        contentId: mockContentId,
      });
      mockUploadSessionModel.findById.mockResolvedValue({
        ...mockSession,
        status: 'completed',
        contentId: mockContentId,
      });

      // Mock cleanup
      jest.spyOn(fsPromises, 'rm').mockResolvedValue(undefined);

      // Act
      const result = await service.completeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result).toHaveProperty('contentId', mockContentId);
      expect(result).toHaveProperty('status', 'processing');
      expect(result).toHaveProperty('fileHash');
      expect(result).toHaveProperty('cdnUrl');
      expect(result.fileHash).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hash

      // Verify security scan was called
      expect(fileUploadSecurityService.performFullSecurityScan).toHaveBeenCalledWith(
        expect.any(Buffer),
        'test-video.mp4',
        'video/mp4',
        expect.any(Number),
        'free',
        mockUserId,
      );

      // Verify content was created with correct data
      expect(mockContentModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'video',
          title: 'Test Video',
          description: 'Test description',
          source: 'upload',
          tags: ['test', 'video'],
          category: 'entertainment',
          status: 'processing',
        }),
      );

      // Verify session was marked as completed
      expect(mockUploadSessionModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockSessionId,
        expect.objectContaining({
          status: 'completed',
        }),
      );
    });

    it('should reject completion for non-existent session', async () => {
      // Arrange
      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(service.completeUpload(mockSessionId, mockUserId)).rejects.toThrow(
        'Upload session not found',
      );
    });

    it('should reject completion for wrong user', async () => {
      // Arrange
      const wrongUserId = new Types.ObjectId().toString();

      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        status: 'uploading',
        totalChunks: 3,
        uploadedChunks: [0, 1, 2],
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      // Act & Assert
      await expect(service.completeUpload(mockSessionId, wrongUserId)).rejects.toThrow(
        'You do not have permission to complete this upload',
      );
    });

    it('should reject completion for already completed session', async () => {
      // Arrange
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        status: 'completed',
        totalChunks: 3,
        uploadedChunks: [0, 1, 2],
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      // Act & Assert
      await expect(service.completeUpload(mockSessionId, mockUserId)).rejects.toThrow(
        'Upload session already completed',
      );
    });

    it('should reject completion for cancelled session', async () => {
      // Arrange
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        status: 'cancelled',
        totalChunks: 3,
        uploadedChunks: [0, 1, 2],
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      // Act & Assert
      await expect(service.completeUpload(mockSessionId, mockUserId)).rejects.toThrow(
        'Upload session has been cancelled',
      );
    });

    it('should reject completion when not all chunks uploaded', async () => {
      // Arrange
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        status: 'uploading',
        totalChunks: 3,
        uploadedChunks: [0, 1], // Missing chunk 2
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      // Act & Assert
      await expect(service.completeUpload(mockSessionId, mockUserId)).rejects.toThrow(
        'Upload incomplete: 2/3 chunks uploaded',
      );
    });

    it('should reject completion when chunks are missing (non-sequential)', async () => {
      // Arrange
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        status: 'uploading',
        totalChunks: 3,
        uploadedChunks: [0, 2], // Missing chunk 1, but count check happens first
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      // Act & Assert
      // The service first checks if count matches, so it will fail with count mismatch
      await expect(service.completeUpload(mockSessionId, mockUserId)).rejects.toThrow(
        'Upload incomplete: 2/3 chunks uploaded',
      );
    });

    it('should handle merge failure and mark session as failed', async () => {
      // Arrange
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-video.mp4',
        fileSize: 1024 * 1024 * 10,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 3,
        uploadedChunks: [0, 1, 2],
        status: 'uploading',
        metadata: {},
        toObject: jest.fn().mockReturnThis(),
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      // Mock chunk read failure
      const fsPromises = require('fs/promises');
      jest.spyOn(fsPromises, 'readFile')
        .mockRejectedValue(new Error('Chunk file not found'));

      // Mock session failure update
      mockUploadSessionModel.findByIdAndUpdate.mockResolvedValue({
        ...mockSession,
        status: 'failed',
      });
      mockUploadSessionModel.findById.mockResolvedValue({
        ...mockSession,
        status: 'failed',
      });

      // Act & Assert
      await expect(service.completeUpload(mockSessionId, mockUserId)).rejects.toThrow(
        'Upload completion failed',
      );

      // Verify session was marked as failed
      expect(mockUploadSessionModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockSessionId,
        expect.objectContaining({
          status: 'failed',
        }),
      );
    });

    it('should use default title from fileName when metadata title is missing', async () => {
      // Arrange
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'my-awesome-video.mp4',
        fileSize: 1024 * 1024 * 10,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 2,
        uploadedChunks: [0, 1],
        chunkSize: 1024 * 1024 * 5,
        status: 'uploading',
        metadata: {}, // No title provided
        toObject: jest.fn().mockReturnThis(),
      };

      const mockContent = {
        _id: new Types.ObjectId(mockContentId),
        userId: new Types.ObjectId(mockUserId),
        type: 'video',
        title: 'my-awesome-video.mp4',
        status: 'processing',
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      // Mock chunk files
      const chunk0 = Buffer.from('chunk0');
      const chunk1 = Buffer.from('chunk1');

      const fsPromises = require('fs/promises');
      jest.spyOn(fsPromises, 'readFile')
        .mockResolvedValueOnce(chunk0)
        .mockResolvedValueOnce(chunk1);

      // Mock security scan to pass
      const fileUploadSecurityService = (service as any).fileUploadSecurityService;
      jest.spyOn(fileUploadSecurityService, 'isFileHashQuarantined').mockReturnValue(false);
      jest.spyOn(fileUploadSecurityService, 'performFullSecurityScan').mockResolvedValue({
        valid: true,
        processedBuffer: Buffer.concat([chunk0, chunk1]),
        sanitizedFilename: 'my-awesome-video.mp4',
        storageFilename: 'uuid-test.mp4',
        detectedMimeType: 'video/mp4',
        malwareScanPerformed: true,
        exifStripped: false,
      });

      mockContentModel.create.mockResolvedValue(mockContent);
      mockUploadSessionModel.findByIdAndUpdate.mockResolvedValue({
        ...mockSession,
        status: 'completed',
      });
      mockUploadSessionModel.findById.mockResolvedValue({
        ...mockSession,
        status: 'completed',
      });

      jest.spyOn(fsPromises, 'rm').mockResolvedValue(undefined);

      // Act
      const result = await service.completeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result).toHaveProperty('contentId', mockContentId);

      // Verify content was created with fileName as title
      expect(mockContentModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'my-awesome-video.mp4',
        }),
      );
    });

    it('should calculate correct file hash for merged chunks', async () => {
      // Arrange
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test.mp4',
        fileSize: 15,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 3,
        uploadedChunks: [0, 1, 2],
        chunkSize: 5,
        status: 'uploading',
        metadata: { title: 'Test' },
        toObject: jest.fn().mockReturnThis(),
      };

      const mockContent = {
        _id: new Types.ObjectId(mockContentId),
        userId: new Types.ObjectId(mockUserId),
        type: 'video',
        title: 'Test',
        status: 'processing',
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      // Mock chunk files with known data
      const chunk0 = Buffer.from('aaaaa');
      const chunk1 = Buffer.from('bbbbb');
      const chunk2 = Buffer.from('ccccc');
      const mergedBuffer = Buffer.concat([chunk0, chunk1, chunk2]);

      const fsPromises = require('fs/promises');
      jest.spyOn(fsPromises, 'readFile')
        .mockResolvedValueOnce(chunk0)
        .mockResolvedValueOnce(chunk1)
        .mockResolvedValueOnce(chunk2);

      // Mock security scan to pass and return the merged buffer
      const fileUploadSecurityService = (service as any).fileUploadSecurityService;
      jest.spyOn(fileUploadSecurityService, 'isFileHashQuarantined').mockReturnValue(false);
      jest.spyOn(fileUploadSecurityService, 'performFullSecurityScan').mockResolvedValue({
        valid: true,
        processedBuffer: mergedBuffer,
        sanitizedFilename: 'test.mp4',
        storageFilename: 'uuid-test.mp4',
        detectedMimeType: 'video/mp4',
        malwareScanPerformed: true,
        exifStripped: false,
      });

      mockContentModel.create.mockResolvedValue(mockContent);
      mockUploadSessionModel.findByIdAndUpdate.mockResolvedValue({
        ...mockSession,
        status: 'completed',
      });
      mockUploadSessionModel.findById.mockResolvedValue({
        ...mockSession,
        status: 'completed',
      });

      jest.spyOn(fsPromises, 'rm').mockResolvedValue(undefined);

      // Act
      const result = await service.completeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result.fileHash).toBeDefined();
      expect(result.fileHash).toMatch(/^[a-f0-9]{64}$/);

      // Calculate expected hash
      const crypto = require('crypto');
      const expectedHash = crypto
        .createHash('sha256')
        .update(mergedBuffer)
        .digest('hex');

      expect(result.fileHash).toBe(expectedHash);
    });

    it('should reject upload when security scan detects malware', async () => {
      // Arrange
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'malicious.mp4',
        fileSize: 15,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 1,
        uploadedChunks: [0],
        chunkSize: 15,
        status: 'uploading',
        metadata: { title: 'Malicious' },
        toObject: jest.fn().mockReturnThis(),
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      const chunk0 = Buffer.from('malicious-content');
      const fsPromises = require('fs/promises');
      jest.spyOn(fsPromises, 'readFile').mockResolvedValueOnce(chunk0);

      // Mock security scan to detect malware
      const fileUploadSecurityService = (service as any).fileUploadSecurityService;
      jest.spyOn(fileUploadSecurityService, 'isFileHashQuarantined').mockReturnValue(false);
      jest.spyOn(fileUploadSecurityService, 'performFullSecurityScan').mockResolvedValue({
        valid: false,
        processedBuffer: chunk0,
        sanitizedFilename: '',
        storageFilename: '',
        detectedMimeType: 'video/mp4',
        malwareScanPerformed: true,
        exifStripped: false,
        error: 'Malware detected: Eicar-Test-Signature',
      });

      // Mock session failure update
      mockUploadSessionModel.findByIdAndUpdate.mockResolvedValue({
        ...mockSession,
        status: 'failed',
      });
      mockUploadSessionModel.findById.mockResolvedValue({
        ...mockSession,
        status: 'failed',
      });

      // Act & Assert
      await expect(service.completeUpload(mockSessionId, mockUserId)).rejects.toThrow(
        'File rejected by security scan: Malware detected: Eicar-Test-Signature',
      );
    });

    it('should reject upload when file hash matches quarantined file', async () => {
      // Arrange
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'reupload.mp4',
        fileSize: 10,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 1,
        uploadedChunks: [0],
        chunkSize: 10,
        status: 'uploading',
        metadata: { title: 'Reupload' },
        toObject: jest.fn().mockReturnThis(),
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      const chunk0 = Buffer.from('quarantined');
      const fsPromises = require('fs/promises');
      jest.spyOn(fsPromises, 'readFile').mockResolvedValueOnce(chunk0);

      // Mock that this file hash was previously quarantined
      const fileUploadSecurityService = (service as any).fileUploadSecurityService;
      jest.spyOn(fileUploadSecurityService, 'isFileHashQuarantined').mockReturnValue(true);

      // Mock session failure update
      mockUploadSessionModel.findByIdAndUpdate.mockResolvedValue({
        ...mockSession,
        status: 'failed',
      });
      mockUploadSessionModel.findById.mockResolvedValue({
        ...mockSession,
        status: 'failed',
      });

      // Act & Assert
      await expect(service.completeUpload(mockSessionId, mockUserId)).rejects.toThrow(
        'this file has been previously identified as malicious',
      );
    });
  });
});
