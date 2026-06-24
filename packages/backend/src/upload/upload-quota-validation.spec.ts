import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UploadService } from './upload.service';
import { StorageService } from '../storage/storage.service';
import { UploadSession } from '../schemas/upload-session.schema';
import { BatchUploadSession } from '../schemas/batch-upload-session.schema';
import { User } from '../schemas/user.schema';
import { Content } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';
import { InitiateUploadDto } from './dto';
import { Types } from 'mongoose';
import { FileFormatValidatorService } from './file-format-validator.service';

/**
 * Upload Quota Validation Tests
 * Tests storage quota validation before accepting uploads
 * Requirements: 3.6, 13.2, 13.9
 */
describe('UploadService - Storage Quota Validation', () => {
  let uploadService: UploadService;
  let storageService: StorageService;
  let userModel: any;
  let uploadSessionModel: any;
  let contentModel: any;
  let redisService: any;
  let configService: any;

  const mockUserId = new Types.ObjectId().toString();

  beforeEach(async () => {
    // Mock models
    uploadSessionModel = {
      create: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      find: jest.fn(),
      deleteMany: jest.fn(),
    };

    userModel = {
      findById: jest.fn(),
      create: jest.fn(),
    };

    contentModel = {
      find: jest.fn(),
      create: jest.fn(),
    };

    // Mock Redis service
    redisService = {
      get: jest.fn(),
      set: jest.fn(),
      setJson: jest.fn(),
      getJson: jest.fn(),
      del: jest.fn(),
    };

    // Mock Config service
    configService = {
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
        {
          provide: getModelToken(UploadSession.name),
          useValue: uploadSessionModel,
        },
        {
          provide: getModelToken(BatchUploadSession.name),
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByIdAndUpdate: jest.fn(),
          },
        },
        {
          provide: getModelToken(User.name),
          useValue: userModel,
        },
        {
          provide: getModelToken(Content.name),
          useValue: contentModel,
        },
        {
          provide: RedisService,
          useValue: redisService,
        },
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    uploadService = module.get<UploadService>(UploadService);
    storageService = module.get<StorageService>(StorageService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Storage Quota Validation - Requirement 3.6', () => {
    it('should reject upload when storage quota is exceeded for free plan', async () => {
      // Setup: User with free plan has 9.5GB used, trying to upload 1GB file
      const currentUsage = 9.5 * 1024 * 1024 * 1024; // 9.5GB
      const fileSize = 1 * 1024 * 1024 * 1024; // 1GB
      const freeQuota = 10 * 1024 * 1024 * 1024; // 10GB

      const mockUser = {
        _id: mockUserId,
        email: 'test@example.com',
        username: 'testuser',
        subscription: {
          plan: 'free',
          status: 'active',
        },
      };

      userModel.findById.mockResolvedValue(mockUser);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const dto: InitiateUploadDto = {
        fileName: 'large-video.mp4',
        fileSize,
        mimeType: 'video/mp4',
        contentType: 'video',
      };

      // Act & Assert
      await expect(uploadService.initiateUpload(mockUserId, dto)).rejects.toThrow(
        ForbiddenException,
      );

      await expect(uploadService.initiateUpload(mockUserId, dto)).rejects.toThrow(
        /Storage quota exceeded/,
      );

      // Verify that upload session was NOT created
      expect(uploadSessionModel.create).not.toHaveBeenCalled();
    });

    it('should reject upload when storage quota is exceeded for pro plan', async () => {
      // Setup: User with pro plan has 149GB used, trying to upload 2GB file
      const currentUsage = 149 * 1024 * 1024 * 1024; // 149GB
      const fileSize = 2 * 1024 * 1024 * 1024; // 2GB
      const proQuota = 150 * 1024 * 1024 * 1024; // 150GB (Growth tier)

      const mockUser = {
        _id: mockUserId,
        email: 'test@example.com',
        username: 'testuser',
        subscription: {
          plan: 'pro',
          status: 'active',
        },
      };

      userModel.findById.mockResolvedValue(mockUser);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const dto: InitiateUploadDto = {
        fileName: 'large-video.mp4',
        fileSize,
        mimeType: 'video/mp4',
        contentType: 'video',
      };

      // Act & Assert
      await expect(uploadService.initiateUpload(mockUserId, dto)).rejects.toThrow(
        ForbiddenException,
      );

      await expect(uploadService.initiateUpload(mockUserId, dto)).rejects.toThrow(
        /Storage quota exceeded/,
      );
    });

    it('should allow upload when within storage quota for free plan', async () => {
      // Setup: User with free plan has 5GB used, trying to upload 100MB file (within 500MB limit)
      const currentUsage = 5 * 1024 * 1024 * 1024; // 5GB
      const fileSize = 100 * 1024 * 1024; // 100MB (within free plan's 500MB per-file limit)
      const freeQuota = 10 * 1024 * 1024 * 1024; // 10GB

      const mockUser = {
        _id: mockUserId,
        email: 'test@example.com',
        username: 'testuser',
        subscription: {
          plan: 'free',
          status: 'active',
        },
      };

      const mockSession = {
        _id: new Types.ObjectId(),
        userId: mockUserId,
        fileName: 'video.mp4',
        fileSize,
        totalChunks: 1,
        chunkSize: 5 * 1024 * 1024,
        uploadedChunks: [],
        status: 'pending',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        toObject: jest.fn().mockReturnThis(),
      };

      userModel.findById.mockResolvedValue(mockUser);
      redisService.get.mockResolvedValue(currentUsage.toString());
      uploadSessionModel.create.mockResolvedValue(mockSession);

      const dto: InitiateUploadDto = {
        fileName: 'video.mp4',
        fileSize,
        mimeType: 'video/mp4',
        contentType: 'video',
      };

      // Act
      const result = await uploadService.initiateUpload(mockUserId, dto);

      // Assert
      expect(result).toBeDefined();
      expect(result.sessionId).toBeDefined();
      expect(uploadSessionModel.create).toHaveBeenCalled();
    });

    it('should allow upload exactly at quota limit', async () => {
      // Setup: User with free plan has 9.5GB used, trying to upload 500MB file (exactly at 10GB total)
      const currentUsage = 9.5 * 1024 * 1024 * 1024; // 9.5GB
      const fileSize = 500 * 1024 * 1024; // 500MB (max for free plan)
      const freeQuota = 10 * 1024 * 1024 * 1024; // 10GB

      const mockUser = {
        _id: mockUserId,
        email: 'test@example.com',
        username: 'testuser',
        subscription: {
          plan: 'free',
          status: 'active',
        },
      };

      const mockSession = {
        _id: new Types.ObjectId(),
        userId: mockUserId,
        fileName: 'video.mp4',
        fileSize,
        totalChunks: 1,
        chunkSize: 5 * 1024 * 1024,
        uploadedChunks: [],
        status: 'pending',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        toObject: jest.fn().mockReturnThis(),
      };

      userModel.findById.mockResolvedValue(mockUser);
      redisService.get.mockResolvedValue(currentUsage.toString());
      uploadSessionModel.create.mockResolvedValue(mockSession);

      const dto: InitiateUploadDto = {
        fileName: 'video.mp4',
        fileSize,
        mimeType: 'video/mp4',
        contentType: 'video',
      };

      // Act
      const result = await uploadService.initiateUpload(mockUserId, dto);

      // Assert
      expect(result).toBeDefined();
      expect(result.sessionId).toBeDefined();
      expect(uploadSessionModel.create).toHaveBeenCalled();
    });

    it('should always allow upload for enterprise plan (unlimited quota)', async () => {
      // Setup: User with enterprise plan has 500GB used, trying to upload 5GB file (max for enterprise)
      const currentUsage = 500 * 1024 * 1024 * 1024; // 500GB
      const fileSize = 5 * 1024 * 1024 * 1024; // 5GB (max per-file for enterprise)

      const mockUser = {
        _id: mockUserId,
        email: 'test@example.com',
        username: 'testuser',
        subscription: {
          plan: 'enterprise',
          status: 'active',
        },
      };

      const mockSession = {
        _id: new Types.ObjectId(),
        userId: mockUserId,
        fileName: 'huge-video.mp4',
        fileSize,
        totalChunks: 20,
        chunkSize: 5 * 1024 * 1024,
        uploadedChunks: [],
        status: 'pending',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        toObject: jest.fn().mockReturnThis(),
      };

      userModel.findById.mockResolvedValue(mockUser);
      redisService.get.mockResolvedValue(currentUsage.toString());
      uploadSessionModel.create.mockResolvedValue(mockSession);

      const dto: InitiateUploadDto = {
        fileName: 'huge-video.mp4',
        fileSize,
        mimeType: 'video/mp4',
        contentType: 'video',
      };

      // Act
      const result = await uploadService.initiateUpload(mockUserId, dto);

      // Assert
      expect(result).toBeDefined();
      expect(result.sessionId).toBeDefined();
      expect(uploadSessionModel.create).toHaveBeenCalled();
    });

    it('should provide clear error message when quota exceeded', async () => {
      // Setup: User with free plan has 9.5GB used, trying to upload 1GB file
      const currentUsage = 9.5 * 1024 * 1024 * 1024; // 9.5GB
      const fileSize = 1 * 1024 * 1024 * 1024; // 1GB

      const mockUser = {
        _id: mockUserId,
        email: 'test@example.com',
        username: 'testuser',
        subscription: {
          plan: 'free',
          status: 'active',
        },
      };

      userModel.findById.mockResolvedValue(mockUser);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const dto: InitiateUploadDto = {
        fileName: 'video.mp4',
        fileSize,
        mimeType: 'video/mp4',
        contentType: 'video',
      };

      // Act & Assert
      try {
        await uploadService.initiateUpload(mockUserId, dto);
        fail('Should have thrown ForbiddenException');
      } catch (error) {
        expect(error).toBeInstanceOf(ForbiddenException);
        expect(error.message).toContain('Storage quota exceeded');
        expect(error.message).toContain('Current usage');
        expect(error.message).toContain('Quota');
        expect(error.message).toContain('Would exceed by');
      }
    });
  });

  describe('Storage Quota Enforcement - Requirement 13.2', () => {
    it('should enforce 10GB quota for free plan', async () => {
      const currentUsage = 10 * 1024 * 1024 * 1024; // 10GB (at limit)
      const fileSize = 1; // Even 1 byte should be rejected

      const mockUser = {
        _id: mockUserId,
        email: 'test@example.com',
        username: 'testuser',
        subscription: {
          plan: 'free',
          status: 'active',
        },
      };

      userModel.findById.mockResolvedValue(mockUser);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const dto: InitiateUploadDto = {
        fileName: 'tiny-file.jpg',
        fileSize,
        mimeType: 'image/jpeg',
        contentType: 'image',
      };

      await expect(uploadService.initiateUpload(mockUserId, dto)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should enforce 150GB quota for pro plan (Growth tier)', async () => {
      const currentUsage = 150 * 1024 * 1024 * 1024; // 150GB (at limit)
      const fileSize = 1; // Even 1 byte should be rejected

      const mockUser = {
        _id: mockUserId,
        email: 'test@example.com',
        username: 'testuser',
        subscription: {
          plan: 'pro',
          status: 'active',
        },
      };

      userModel.findById.mockResolvedValue(mockUser);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const dto: InitiateUploadDto = {
        fileName: 'tiny-file.jpg',
        fileSize,
        mimeType: 'image/jpeg',
        contentType: 'image',
      };

      await expect(uploadService.initiateUpload(mockUserId, dto)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should not enforce quota for enterprise plan (unlimited)', async () => {
      const currentUsage = 1000 * 1024 * 1024 * 1024; // 1TB
      const fileSize = 5 * 1024 * 1024 * 1024; // 5GB (max per-file for enterprise)

      const mockUser = {
        _id: mockUserId,
        email: 'test@example.com',
        username: 'testuser',
        subscription: {
          plan: 'enterprise',
          status: 'active',
        },
      };

      const mockSession = {
        _id: new Types.ObjectId(),
        userId: mockUserId,
        fileName: 'huge-video.mp4',
        fileSize,
        totalChunks: 20,
        chunkSize: 5 * 1024 * 1024,
        uploadedChunks: [],
        status: 'pending',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        toObject: jest.fn().mockReturnThis(),
      };

      userModel.findById.mockResolvedValue(mockUser);
      redisService.get.mockResolvedValue(currentUsage.toString());
      uploadSessionModel.create.mockResolvedValue(mockSession);

      const dto: InitiateUploadDto = {
        fileName: 'huge-video.mp4',
        fileSize,
        mimeType: 'video/mp4',
        contentType: 'video',
      };

      const result = await uploadService.initiateUpload(mockUserId, dto);

      expect(result).toBeDefined();
      expect(result.sessionId).toBeDefined();
    });
  });

  describe('Storage Usage Calculation - Requirement 13.9', () => {
    it('should calculate storage usage from existing content', async () => {
      const mockContents = [
        { metadata: { size: 1 * 1024 * 1024 * 1024 } }, // 1GB
        { metadata: { size: 2 * 1024 * 1024 * 1024 } }, // 2GB
        { metadata: { size: 1.5 * 1024 * 1024 * 1024 } }, // 1.5GB
      ];

      redisService.get.mockResolvedValue(null); // No cache
      contentModel.find.mockResolvedValue(mockContents);

      const usage = await storageService.calculateStorageUsage(mockUserId);

      expect(usage).toBe(4.5 * 1024 * 1024 * 1024); // 4.5GB total
      expect(contentModel.find).toHaveBeenCalledWith({
        userId: expect.any(Types.ObjectId),
      });
    });

    it('should use cached storage usage when available', async () => {
      const cachedUsage = (5 * 1024 * 1024 * 1024).toString(); // 5GB
      redisService.get.mockResolvedValue(cachedUsage);

      const usage = await storageService.calculateStorageUsage(mockUserId);

      expect(usage).toBe(5 * 1024 * 1024 * 1024);
      expect(contentModel.find).not.toHaveBeenCalled(); // Should not query DB
    });

    it('should display storage usage as percentage of quota', async () => {
      const usedBytes = 7.5 * 1024 * 1024 * 1024; // 7.5GB
      redisService.get.mockResolvedValue(usedBytes.toString());

      const stats = await storageService.getStorageStats(mockUserId, 'free');

      expect(stats.percentageUsed).toBe(75); // 7.5GB / 10GB = 75%
      expect(stats.usedGB).toBe(7.5);
      expect(stats.quotaGB).toBe(10);
      expect(stats.remainingGB).toBe(2.5);
    });
  });

  describe('Edge Cases', () => {
    it('should handle user not found', async () => {
      userModel.findById.mockResolvedValue(null);

      const dto: InitiateUploadDto = {
        fileName: 'video.mp4',
        fileSize: 1024,
        mimeType: 'video/mp4',
        contentType: 'video',
      };

      await expect(uploadService.initiateUpload(mockUserId, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should handle zero storage usage', async () => {
      const mockUser = {
        _id: mockUserId,
        email: 'test@example.com',
        username: 'testuser',
        subscription: {
          plan: 'free',
          status: 'active',
        },
      };

      const mockSession = {
        _id: new Types.ObjectId(),
        userId: mockUserId,
        fileName: 'first-video.mp4',
        fileSize: 1024,
        totalChunks: 1,
        chunkSize: 5 * 1024 * 1024,
        uploadedChunks: [],
        status: 'pending',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        toObject: jest.fn().mockReturnThis(),
      };

      userModel.findById.mockResolvedValue(mockUser);
      redisService.get.mockResolvedValue('0'); // No usage
      uploadSessionModel.create.mockResolvedValue(mockSession);

      const dto: InitiateUploadDto = {
        fileName: 'first-video.mp4',
        fileSize: 1024,
        mimeType: 'video/mp4',
        contentType: 'video',
      };

      const result = await uploadService.initiateUpload(mockUserId, dto);

      expect(result).toBeDefined();
      expect(result.sessionId).toBeDefined();
    });

    it('should handle very small files', async () => {
      const mockUser = {
        _id: mockUserId,
        email: 'test@example.com',
        username: 'testuser',
        subscription: {
          plan: 'free',
          status: 'active',
        },
      };

      const mockSession = {
        _id: new Types.ObjectId(),
        userId: mockUserId,
        fileName: 'tiny.jpg',
        fileSize: 100, // 100 bytes
        totalChunks: 1,
        chunkSize: 5 * 1024 * 1024,
        uploadedChunks: [],
        status: 'pending',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        toObject: jest.fn().mockReturnThis(),
      };

      userModel.findById.mockResolvedValue(mockUser);
      redisService.get.mockResolvedValue('0');
      uploadSessionModel.create.mockResolvedValue(mockSession);

      const dto: InitiateUploadDto = {
        fileName: 'tiny.jpg',
        fileSize: 100,
        mimeType: 'image/jpeg',
        contentType: 'image',
      };

      const result = await uploadService.initiateUpload(mockUserId, dto);

      expect(result).toBeDefined();
    });
  });
});
