import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { getQueueToken } from '@nestjs/bull';
import { VerificationService } from './verification.service';
import { InstagramScraperService } from './instagram-scraper.service';
import { CDNService } from '../cdn/cdn.service';
import { VerificationRequest, VerificationMethod, VerificationStatus } from '../schemas/verification-request.schema';
import { User } from '../schemas/user.schema';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('VerificationService - Screenshot Upload', () => {
  let service: VerificationService;
  let mockVerificationRequestModel: any;
  let mockUserModel: any;
  let mockCDNService: any;
  let mockQueue: any;

  beforeEach(async () => {
    // Mock verification request model
    mockVerificationRequestModel = {
      findById: jest.fn(),
      findOne: jest.fn(),
      countDocuments: jest.fn(),
    };

    // Mock user model
    mockUserModel = {
      findById: jest.fn(),
      findOne: jest.fn(),
    };

    // Mock CDN service
    mockCDNService = {
      uploadFile: jest.fn(),
    };

    // Mock queue
    mockQueue = {
      add: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VerificationService,
        {
          provide: getModelToken(VerificationRequest.name),
          useValue: mockVerificationRequestModel,
        },
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
        {
          provide: InstagramScraperService,
          useValue: {},
        },
        {
          provide: CDNService,
          useValue: mockCDNService,
        },
        {
          provide: getQueueToken('verification-review'),
          useValue: mockQueue,
        },
      ],
    }).compile();

    service = module.get<VerificationService>(VerificationService);
  });

  describe('uploadVerificationScreenshot', () => {
    // TODO: Re-enable when Bull queue is configured
    it.skip('should upload screenshot and queue for review', async () => {
      // Arrange
      const requestId = '507f1f77bcf86cd799439011';
      const userId = '507f1f77bcf86cd799439012';
      const instagramUsername = 'testuser';
      const screenshot = Buffer.from('fake-image-data');
      const fileName = 'screenshot.jpg';
      const mimeType = 'image/jpeg';

      const mockRequest = {
        _id: requestId,
        userId: { toString: () => userId },
        instagramUsername,
        method: VerificationMethod.SCREENSHOT,
        status: VerificationStatus.PENDING,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        attempts: [],
        save: jest.fn().mockResolvedValue(true),
      };

      mockVerificationRequestModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      });

      mockCDNService.uploadFile.mockResolvedValue({
        url: 'https://cdn.example.com/verification-screenshot.jpg',
        cdnUrl: 'https://cdn.example.com/verification-screenshot.jpg',
        key: 'verification-screenshot.jpg',
        size: screenshot.length,
      });

      mockQueue.add.mockResolvedValue({ id: 'job-123' });

      // Act
      const result = await service.uploadVerificationScreenshot(
        requestId,
        screenshot,
        fileName,
        mimeType,
      );

      // Assert
      expect(mockVerificationRequestModel.findById).toHaveBeenCalledWith(requestId);
      expect(mockCDNService.uploadFile).toHaveBeenCalledWith(
        screenshot,
        expect.objectContaining({
          contentType: mimeType,
          isPublic: false,
          metadata: expect.objectContaining({
            requestId,
            userId,
            instagramUsername,
          }),
        }),
      );
      expect(mockQueue.add).toHaveBeenCalledWith(
        expect.objectContaining({
          requestId,
          userId,
          instagramUsername,
          screenshotUrl: 'https://cdn.example.com/verification-screenshot.jpg',
        }),
        expect.any(Object),
      );
      expect(mockRequest.save).toHaveBeenCalled();
      expect(result.status).toBe(VerificationStatus.IN_PROGRESS);
      expect(result.screenshotUrl).toBe('https://cdn.example.com/verification-screenshot.jpg');
    });

    it('should reject if request not found', async () => {
      // Arrange
      const requestId = '507f1f77bcf86cd799439011';
      const screenshot = Buffer.from('fake-image-data');
      const fileName = 'screenshot.jpg';
      const mimeType = 'image/jpeg';

      mockVerificationRequestModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      // Act & Assert
      await expect(
        service.uploadVerificationScreenshot(requestId, screenshot, fileName, mimeType),
      ).rejects.toThrow(NotFoundException);
    });

    it('should reject if method is not screenshot', async () => {
      // Arrange
      const requestId = '507f1f77bcf86cd799439011';
      const screenshot = Buffer.from('fake-image-data');
      const fileName = 'screenshot.jpg';
      const mimeType = 'image/jpeg';

      const mockRequest = {
        _id: requestId,
        method: VerificationMethod.OAUTH, // Wrong method
        status: VerificationStatus.PENDING,
      };

      mockVerificationRequestModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      });

      // Act & Assert
      await expect(
        service.uploadVerificationScreenshot(requestId, screenshot, fileName, mimeType),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject if file type is invalid', async () => {
      // Arrange
      const requestId = '507f1f77bcf86cd799439011';
      const screenshot = Buffer.from('fake-image-data');
      const fileName = 'document.pdf';
      const mimeType = 'application/pdf'; // Invalid type

      const mockRequest = {
        _id: requestId,
        method: VerificationMethod.SCREENSHOT,
        status: VerificationStatus.PENDING,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      };

      mockVerificationRequestModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      });

      // Act & Assert
      await expect(
        service.uploadVerificationScreenshot(requestId, screenshot, fileName, mimeType),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject if file size exceeds limit', async () => {
      // Arrange
      const requestId = '507f1f77bcf86cd799439011';
      const screenshot = Buffer.alloc(11 * 1024 * 1024); // 11MB (exceeds 10MB limit)
      const fileName = 'screenshot.jpg';
      const mimeType = 'image/jpeg';

      const mockRequest = {
        _id: requestId,
        method: VerificationMethod.SCREENSHOT,
        status: VerificationStatus.PENDING,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      };

      mockVerificationRequestModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      });

      // Act & Assert
      await expect(
        service.uploadVerificationScreenshot(requestId, screenshot, fileName, mimeType),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject if request has expired', async () => {
      // Arrange
      const requestId = '507f1f77bcf86cd799439011';
      const screenshot = Buffer.from('fake-image-data');
      const fileName = 'screenshot.jpg';
      const mimeType = 'image/jpeg';

      const mockRequest = {
        _id: requestId,
        method: VerificationMethod.SCREENSHOT,
        status: VerificationStatus.PENDING,
        expiresAt: new Date(Date.now() - 1000), // Expired
        save: jest.fn(),
      };

      mockVerificationRequestModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      });

      // Act & Assert
      await expect(
        service.uploadVerificationScreenshot(requestId, screenshot, fileName, mimeType),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('manualReview', () => {
    it('should approve verification when approved is true', async () => {
      // Arrange
      const requestId = '507f1f77bcf86cd799439011';
      const userId = '507f1f77bcf86cd799439012';
      const reviewNotes = 'Screenshot verified successfully';

      const mockRequest = {
        _id: requestId,
        userId: { toString: () => userId },
        method: VerificationMethod.SCREENSHOT,
        status: VerificationStatus.IN_PROGRESS,
        attempts: [],
        save: jest.fn().mockResolvedValue(true),
      };

      const mockUser = {
        _id: userId,
        instagram: {
          verified: false,
        },
        save: jest.fn().mockResolvedValue(true),
      };

      mockVerificationRequestModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      });

      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      // Act
      await service.manualReview(requestId, true, reviewNotes);

      // Assert
      expect(mockRequest.save).toHaveBeenCalled();
      expect(mockUser.save).toHaveBeenCalled();
      expect(mockUser.instagram.verified).toBe(true);
    });

    it('should reject verification when approved is false', async () => {
      // Arrange
      const requestId = '507f1f77bcf86cd799439011';
      const reviewNotes = 'Screenshot does not show ownership';

      const mockRequest = {
        _id: requestId,
        method: VerificationMethod.SCREENSHOT,
        status: VerificationStatus.IN_PROGRESS,
        attempts: [],
        save: jest.fn().mockResolvedValue(true),
      };

      mockVerificationRequestModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      });

      // Act
      await service.manualReview(requestId, false, reviewNotes);

      // Assert
      expect(mockRequest.save).toHaveBeenCalled();
      expect(mockRequest.status).toBe(VerificationStatus.FAILED);
      expect(mockRequest.failureReason).toBe(reviewNotes);
    });
  });
});
