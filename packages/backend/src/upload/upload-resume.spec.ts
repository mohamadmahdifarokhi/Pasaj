import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { UploadService } from './upload.service';
import { UploadSession } from '../schemas/upload-session.schema';
import { BatchUploadSession } from '../schemas/batch-upload-session.schema';
import { User } from '../schemas/user.schema';
import { Content } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';
import { StorageService } from '../storage/storage.service';
import { FileFormatValidatorService } from './file-format-validator.service';
import { Types } from 'mongoose';

/**
 * Upload Resume Functionality Tests
 * Requirements: 3.9 (Resume interrupted uploads)
 *
 * Tests the ability to resume interrupted uploads by:
 * - Retrieving upload session status
 * - Returning list of completed chunks
 * - Identifying missing chunks
 * - Validating user ownership
 * - Handling expired sessions
 */
describe('UploadService - Resume Upload', () => {
  let service: UploadService;
  let mockUploadSessionModel: any;
  let mockUserModel: any;
  let mockContentModel: any;
  let mockRedisService: any;
  let mockConfigService: any;

  const mockUserId = new Types.ObjectId().toString();
  const mockSessionId = new Types.ObjectId().toString();
  const otherUserId = new Types.ObjectId().toString();

  // Helper function to create mock session with toObject method
  const createMockSession = (data: any) => ({
    ...data,
    toObject: function() { return this; },
  });

  beforeEach(async () => {
    // Mock UploadSession model
    mockUploadSessionModel = {
      create: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      find: jest.fn(),
      deleteMany: jest.fn(),
    };

    // Mock BatchUploadSession model
    const mockBatchUploadSessionModel = {
      create: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      find: jest.fn(),
      deleteMany: jest.fn(),
    };

    // Mock User model
    mockUserModel = {
      findById: jest.fn(),
    };

    // Mock Content model
    mockContentModel = {
      create: jest.fn(),
      find: jest.fn(),
    };

    // Mock Redis service
    mockRedisService = {
      getJson: jest.fn(),
      setJson: jest.fn(),
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    // Mock Storage service
    const mockStorageService = {
      uploadFile: jest.fn(),
      deleteFile: jest.fn(),
      getFileUrl: jest.fn(),
    };

    // Mock FileFormatValidator service
    const mockFileFormatValidator = {
      validateFormat: jest.fn().mockResolvedValue(true),
      getSupportedFormats: jest.fn(),
    };

    // Mock Config service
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
          provide: StorageService,
          useValue: mockStorageService,
        },
        {
          provide: FileFormatValidatorService,
          useValue: mockFileFormatValidator,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<UploadService>(UploadService);
  });

  describe('resumeUpload', () => {
    it('should return session info with completed and missing chunks', async () => {
      // Arrange
      const mockSession = createMockSession({
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-video.mp4',
        fileSize: 52428800, // 50MB
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 10,
        chunkSize: 5242880, // 5MB
        uploadedChunks: [0, 1, 2, 5, 6], // Some chunks uploaded
        status: 'uploading',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);
      mockRedisService.setJson.mockResolvedValue(undefined);

      // Act
      const result = await service.resumeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result.sessionId).toBe(mockSessionId);
      expect(result.fileName).toBe('test-video.mp4');
      expect(result.fileSize).toBe(52428800);
      expect(result.totalChunks).toBe(10);
      expect(result.chunkSize).toBe(5242880);
      expect(result.uploadedChunks).toEqual([0, 1, 2, 5, 6]);
      expect(result.missingChunks).toEqual([3, 4, 7, 8, 9]);
      expect(result.status).toBe('uploading');
      expect(result.progress).toBe(50); // 5 out of 10 chunks = 50%
      expect(result.canResume).toBe(true);
      expect(result.message).toContain('5 remaining chunk(s)');
    });

    it('should indicate all chunks uploaded when upload is complete', async () => {
      // Arrange
      const mockSession = createMockSession({
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-video.mp4',
        fileSize: 52428800,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 10,
        chunkSize: 5242880,
        uploadedChunks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], // All chunks uploaded
        status: 'uploading',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);
      mockRedisService.setJson.mockResolvedValue(undefined);

      // Act
      const result = await service.resumeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result.uploadedChunks).toHaveLength(10);
      expect(result.missingChunks).toHaveLength(0);
      expect(result.progress).toBe(100);
      expect(result.canResume).toBe(true);
      expect(result.message).toContain('All chunks uploaded');
    });

    it('should indicate session cannot be resumed if expired', async () => {
      // Arrange
      const mockSession = createMockSession({
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-video.mp4',
        fileSize: 52428800,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 10,
        chunkSize: 5242880,
        uploadedChunks: [0, 1, 2],
        status: 'uploading',
        expiresAt: new Date(Date.now() - 1000), // Expired 1 second ago
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);
      mockRedisService.setJson.mockResolvedValue(undefined);

      // Act
      const result = await service.resumeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result.canResume).toBe(false);
      expect(result.message).toContain('expired');
    });

    it('should indicate session cannot be resumed if completed', async () => {
      // Arrange
      const mockSession = createMockSession({
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-video.mp4',
        fileSize: 52428800,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 10,
        chunkSize: 5242880,
        uploadedChunks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        status: 'completed',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);
      mockRedisService.setJson.mockResolvedValue(undefined);

      // Act
      const result = await service.resumeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result.canResume).toBe(false);
      expect(result.status).toBe('completed');
      expect(result.message).toContain('already been completed');
    });

    it('should indicate session cannot be resumed if cancelled', async () => {
      // Arrange
      const mockSession = createMockSession({
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-video.mp4',
        fileSize: 52428800,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 10,
        chunkSize: 5242880,
        uploadedChunks: [0, 1, 2],
        status: 'cancelled',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);
      mockRedisService.setJson.mockResolvedValue(undefined);

      // Act
      const result = await service.resumeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result.canResume).toBe(false);
      expect(result.status).toBe('cancelled');
      expect(result.message).toContain('cancelled');
    });

    it('should indicate session cannot be resumed if failed', async () => {
      // Arrange
      const mockSession = createMockSession({
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-video.mp4',
        fileSize: 52428800,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 10,
        chunkSize: 5242880,
        uploadedChunks: [0, 1, 2],
        status: 'failed',
        errorMessage: 'Network error',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);
      mockRedisService.setJson.mockResolvedValue(undefined);

      // Act
      const result = await service.resumeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result.canResume).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.message).toContain('failed');
      expect(result.message).toContain('Network error');
    });

    it('should throw BadRequestException if session not found', async () => {
      // Arrange
      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.resumeUpload(mockSessionId, mockUserId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException if user does not own the session', async () => {
      // Arrange
      const mockSession = createMockSession({
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(otherUserId), // Different user
        fileName: 'test-video.mp4',
        fileSize: 52428800,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 10,
        chunkSize: 5242880,
        uploadedChunks: [0, 1, 2],
        status: 'uploading',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);
      mockRedisService.setJson.mockResolvedValue(undefined);

      // Act & Assert
      await expect(
        service.resumeUpload(mockSessionId, mockUserId),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should handle session with no chunks uploaded', async () => {
      // Arrange
      const mockSession = createMockSession({
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-video.mp4',
        fileSize: 52428800,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 10,
        chunkSize: 5242880,
        uploadedChunks: [], // No chunks uploaded yet
        status: 'pending',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);
      mockRedisService.setJson.mockResolvedValue(undefined);

      // Act
      const result = await service.resumeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result.uploadedChunks).toHaveLength(0);
      expect(result.missingChunks).toHaveLength(10);
      expect(result.missingChunks).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(result.progress).toBe(0);
      expect(result.canResume).toBe(true);
    });

    it('should handle session with chunks uploaded out of order', async () => {
      // Arrange
      const mockSession = createMockSession({
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-video.mp4',
        fileSize: 52428800,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 10,
        chunkSize: 5242880,
        uploadedChunks: [9, 3, 1, 7, 5], // Out of order
        status: 'uploading',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);
      mockRedisService.setJson.mockResolvedValue(undefined);

      // Act
      const result = await service.resumeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result.uploadedChunks).toEqual([9, 3, 1, 7, 5]);
      expect(result.missingChunks).toEqual([0, 2, 4, 6, 8]);
      expect(result.progress).toBe(50); // 5 out of 10
      expect(result.canResume).toBe(true);
    });

    it('should retrieve session from Redis cache if available', async () => {
      // Arrange
      const mockSession = {
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-video.mp4',
        fileSize: 52428800,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 10,
        chunkSize: 5242880,
        uploadedChunks: [0, 1, 2],
        status: 'uploading',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockRedisService.getJson.mockResolvedValue(mockSession);

      // Act
      const result = await service.resumeUpload(mockSessionId, mockUserId);

      // Assert
      expect(mockRedisService.getJson).toHaveBeenCalled();
      expect(mockUploadSessionModel.findById).not.toHaveBeenCalled();
      expect(result.sessionId).toBe(mockSessionId);
    });

    it('should handle image content type', async () => {
      // Arrange
      const mockSession = createMockSession({
        _id: new Types.ObjectId(mockSessionId),
        userId: new Types.ObjectId(mockUserId),
        fileName: 'test-image.jpg',
        fileSize: 10485760, // 10MB
        mimeType: 'image/jpeg',
        contentType: 'image',
        totalChunks: 2,
        chunkSize: 5242880,
        uploadedChunks: [0],
        status: 'uploading',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockRedisService.getJson.mockResolvedValue(null);
      mockUploadSessionModel.findById.mockResolvedValue(mockSession);
      mockRedisService.setJson.mockResolvedValue(undefined);

      // Act
      const result = await service.resumeUpload(mockSessionId, mockUserId);

      // Assert
      expect(result.contentType).toBe('image');
      expect(result.mimeType).toBe('image/jpeg');
      expect(result.fileName).toBe('test-image.jpg');
    });
  });
});
