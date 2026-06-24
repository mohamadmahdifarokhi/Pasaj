import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { VerificationService } from './verification.service';
import { InstagramScraperService } from './instagram-scraper.service';
import { CDNService } from '../cdn/cdn.service';
import {
  VerificationRequest,
  VerificationRequestDocument,
  VerificationMethod,
  VerificationStatus,
} from '../schemas/verification-request.schema';
import { User, UserDocument } from '../schemas/user.schema';

describe('VerificationService - OAuth', () => {
  let service: VerificationService;
  let verificationRequestModel: Model<VerificationRequestDocument>;
  let userModel: Model<UserDocument>;

  const mockUserId = new Types.ObjectId().toString();
  const mockInstagramUsername = 'test_user';
  const mockRequestId = new Types.ObjectId().toString();

  const mockUser = {
    _id: new Types.ObjectId(mockUserId),
    email: 'test@example.com',
    username: 'testuser',
    instagram: {
      username: mockInstagramUsername,
      verified: false,
    },
    save: jest.fn().mockResolvedValue(true),
  };

  const mockVerificationRequest = {
    _id: new Types.ObjectId(mockRequestId),
    userId: new Types.ObjectId(mockUserId),
    instagramUsername: mockInstagramUsername,
    method: VerificationMethod.OAUTH,
    status: VerificationStatus.PENDING,
    attempts: [],
    save: jest.fn().mockResolvedValue(true),
  };

  beforeEach(async () => {
    const mockVerificationRequestModelConstructor = jest.fn().mockImplementation((data) => ({
      ...data,
      _id: new Types.ObjectId(),
      save: jest.fn().mockResolvedValue({ ...data, _id: new Types.ObjectId() }),
    }));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VerificationService,
        {
          provide: getModelToken(VerificationRequest.name),
          useValue: Object.assign(mockVerificationRequestModelConstructor, {
            findById: jest.fn(),
            findOne: jest.fn(),
            create: jest.fn(),
          }),
        },
        {
          provide: getModelToken(User.name),
          useValue: {
            findById: jest.fn(),
            findOne: jest.fn(),
          },
        },
        {
          provide: InstagramScraperService,
          useValue: {
            validateStoryVerification: jest.fn(),
            validatePostVerification: jest.fn(),
            validateBioVerification: jest.fn(),
          },
        },
        {
          provide: CDNService,
          useValue: {
            uploadFile: jest.fn(),
            deleteFile: jest.fn(),
            getFileUrl: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<VerificationService>(VerificationService);
    verificationRequestModel = module.get<Model<VerificationRequestDocument>>(
      getModelToken(VerificationRequest.name),
    );
    userModel = module.get<Model<UserDocument>>(getModelToken(User.name));
  });

  describe('verifyViaOAuth', () => {
    it('should successfully verify account via OAuth when username matches', async () => {
      // Arrange
      const mockRequest = {
        ...mockVerificationRequest,
        _id: new Types.ObjectId(mockRequestId),
      };

      jest.spyOn(verificationRequestModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      } as any);

      jest.spyOn(userModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      } as any);

      // Act
      const result = await service.verifyViaOAuth(
        mockUserId,
        mockInstagramUsername,
        mockRequestId,
      );

      // Assert
      expect(result).toBeDefined();
      expect(mockRequest.save).toHaveBeenCalled();
      expect(mockUser.save).toHaveBeenCalled();
      expect(mockUser.instagram.verified).toBe(true);
    });

    it('should throw BadRequestException when username does not match', async () => {
      // Arrange
      const differentUsername = 'different_user';
      const mockRequest = {
        ...mockVerificationRequest,
        _id: new Types.ObjectId(mockRequestId),
      };

      jest.spyOn(verificationRequestModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      } as any);

      // Act & Assert
      await expect(
        service.verifyViaOAuth(mockUserId, differentUsername, mockRequestId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when verification request not found', async () => {
      // Arrange
      jest.spyOn(verificationRequestModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      } as any);

      // Act & Assert
      await expect(
        service.verifyViaOAuth(mockUserId, mockInstagramUsername, mockRequestId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should create new verification request when requestId not provided', async () => {
      // Arrange
      const newRequest = {
        ...mockVerificationRequest,
        _id: new Types.ObjectId(),
      };

      jest.spyOn(userModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      } as any);

      jest.spyOn(userModel, 'findOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      } as any);

      jest.spyOn(verificationRequestModel, 'findOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      } as any);

      // Mock the model constructor to return a saveable object
      (verificationRequestModel as any).mockImplementation((data: any) => ({
        ...data,
        _id: newRequest._id,
        save: jest.fn().mockResolvedValue(newRequest),
      }));

      jest.spyOn(verificationRequestModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(newRequest),
      } as any);

      // Act
      const result = await service.verifyViaOAuth(mockUserId, mockInstagramUsername);

      // Assert
      expect(result).toBeDefined();
    });

    it('should complete verification within 5 seconds (Requirement 2.3)', async () => {
      // Arrange
      const mockRequest = {
        ...mockVerificationRequest,
        _id: new Types.ObjectId(mockRequestId),
      };

      jest.spyOn(verificationRequestModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      } as any);

      jest.spyOn(userModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      } as any);

      const startTime = Date.now();

      // Act
      await service.verifyViaOAuth(mockUserId, mockInstagramUsername, mockRequestId);

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Assert
      // Verification should complete within 5 seconds (5000ms)
      expect(duration).toBeLessThan(5000);
    });
  });

  describe('getOrCreateOAuthRequest', () => {
    it('should return existing pending OAuth request', async () => {
      // Arrange
      const mockRequest = {
        ...mockVerificationRequest,
        _id: new Types.ObjectId(mockRequestId),
      };

      jest.spyOn(verificationRequestModel, 'findOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      } as any);

      // Act
      const result = await service.getOrCreateOAuthRequest(mockUserId, mockInstagramUsername);

      // Assert
      expect(result).toBeDefined();
      expect(result._id).toEqual(mockRequest._id);
    });

    it('should create new OAuth request when none exists', async () => {
      // Arrange
      const newRequest = {
        ...mockVerificationRequest,
        _id: new Types.ObjectId(),
      };

      jest.spyOn(verificationRequestModel, 'findOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      } as any);

      jest.spyOn(userModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      } as any);

      jest.spyOn(userModel, 'findOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      } as any);

      // Mock the model constructor
      (verificationRequestModel as any).mockImplementation((data: any) => ({
        ...data,
        _id: newRequest._id,
        save: jest.fn().mockResolvedValue(newRequest),
      }));

      // Act
      const result = await service.getOrCreateOAuthRequest(mockUserId, mockInstagramUsername);

      // Assert
      expect(result).toBeDefined();
    });
  });

  describe('OAuth verification flow', () => {
    it('should handle complete OAuth flow successfully', async () => {
      // Arrange
      const mockRequest = {
        ...mockVerificationRequest,
        _id: new Types.ObjectId(mockRequestId),
      };

      jest.spyOn(verificationRequestModel, 'findOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      } as any);

      jest.spyOn(verificationRequestModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRequest),
      } as any);

      jest.spyOn(userModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      } as any);

      // Act
      // Step 1: Get or create OAuth request
      const request = await service.getOrCreateOAuthRequest(mockUserId, mockInstagramUsername);

      // Step 2: Verify via OAuth
      const result = await service.verifyViaOAuth(
        mockUserId,
        mockInstagramUsername,
        (request as any)._id.toString(),
      );

      // Assert
      expect(result).toBeDefined();
      expect(mockUser.instagram.verified).toBe(true);
    });
  });
});
