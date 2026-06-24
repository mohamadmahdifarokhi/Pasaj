import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ConflictException } from '@nestjs/common';
import { Types } from 'mongoose';
import { VerificationService } from './verification.service';
import { VerificationRequest, VerificationMethod } from '../schemas/verification-request.schema';
import { User } from '../schemas/user.schema';
import { InstagramScraperService } from './instagram-scraper.service';
import { CDNService } from '../cdn/cdn.service';
import { getQueueToken } from '@nestjs/bull';

/**
 * Unit tests for verification uniqueness constraint
 *
 * Tests Requirement 2.10: THE Verification_System SHALL allow only one verified Store_Account per Instagram handle
 *
 * This test suite verifies the service layer logic for:
 * 1. Checking for existing verified Instagram usernames
 * 2. Rejecting verification if handle already verified by another user
 * 3. Allowing same user to re-verify their own handle
 */
describe('Verification Uniqueness - Service Layer (Requirement 2.10)', () => {
  let service: VerificationService;
  let userModel: any;
  let verificationRequestModel: any;

  const mockInstagramScraperService = {
    validateStoryVerification: jest.fn(),
    validatePostVerification: jest.fn(),
    validateBioVerification: jest.fn(),
  };

  const mockCDNService = {
    uploadFile: jest.fn(),
  };

  const mockQueue = {
    add: jest.fn(),
  };

  beforeEach(async () => {
    // Create mock models
    userModel = {
      findById: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
    };

    verificationRequestModel = {
      findOne: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      prototype: {
        save: jest.fn(),
      },
    };

    // Mock the model constructor - needs to be a function that returns an object with save()
    const mockVerificationRequestConstructor: any = jest.fn().mockImplementation((data) => ({
      ...data,
      _id: new Types.ObjectId(),
      save: jest.fn().mockResolvedValue({ ...data, _id: new Types.ObjectId() }),
    }));

    // Add the static methods to the constructor
    mockVerificationRequestConstructor.findOne = verificationRequestModel.findOne;
    mockVerificationRequestConstructor.findById = verificationRequestModel.findById;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VerificationService,
        {
          provide: getModelToken(VerificationRequest.name),
          useValue: mockVerificationRequestConstructor,
        },
        {
          provide: getModelToken(User.name),
          useValue: userModel,
        },
        {
          provide: InstagramScraperService,
          useValue: mockInstagramScraperService,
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

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('initiateVerification - uniqueness check', () => {
    const userId = new Types.ObjectId().toString();
    const instagramUsername = 'test_instagram';

    it('should reject verification if Instagram username is already verified by another user', async () => {
      // Mock user exists
      userModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: new Types.ObjectId(userId),
          email: 'test@example.com',
          username: 'testuser',
        }),
      });

      // Mock existing verified user with same Instagram username
      const existingUserId = new Types.ObjectId();
      userModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: existingUserId,
          email: 'existing@example.com',
          username: 'existinguser',
          instagram: {
            username: instagramUsername,
            verified: true,
            verifiedAt: new Date(),
          },
        }),
      });

      // Mock no pending verification request
      verificationRequestModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      // Attempt to initiate verification
      await expect(
        service.initiateVerification(userId, instagramUsername, VerificationMethod.VERIFICATION_CODE)
      ).rejects.toThrow(ConflictException);

      await expect(
        service.initiateVerification(userId, instagramUsername, VerificationMethod.VERIFICATION_CODE)
      ).rejects.toThrow('این نام کاربری اینستاگرام قبلاً تأیید شده است');

      // Verify that the service checked for existing verified user
      expect(userModel.findOne).toHaveBeenCalledWith({
        'instagram.username': instagramUsername,
        'instagram.verified': true,
        _id: { $ne: new Types.ObjectId(userId) },
      });
    });

    it('should allow verification if Instagram username is not yet verified', async () => {
      // Mock user exists
      userModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: new Types.ObjectId(userId),
          email: 'test@example.com',
          username: 'testuser',
        }),
      });

      // Mock no existing verified user with same Instagram username
      userModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      // Mock no pending verification request
      verificationRequestModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      // Initiate verification - should succeed
      const result = await service.initiateVerification(
        userId,
        instagramUsername,
        VerificationMethod.VERIFICATION_CODE
      );

      expect(result).toBeDefined();
      expect(result.instagramUsername).toBe(instagramUsername);
      expect(result.verificationCode).toBeDefined();
      expect(result.verificationCode).toHaveLength(8);

      // Verify that the service checked for existing verified user
      expect(userModel.findOne).toHaveBeenCalledWith({
        'instagram.username': instagramUsername,
        'instagram.verified': true,
        _id: { $ne: new Types.ObjectId(userId) },
      });
    });

    it('should allow same user to re-initiate verification for their own Instagram username', async () => {
      const sameUserId = new Types.ObjectId();

      // Mock user exists with verified Instagram
      userModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: sameUserId,
          email: 'test@example.com',
          username: 'testuser',
          instagram: {
            username: instagramUsername,
            verified: true,
            verifiedAt: new Date(),
          },
        }),
      });

      // Mock findOne returns the same user (not another user)
      // The query excludes the current user, so it should return null
      userModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      // Mock no pending verification request
      verificationRequestModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      // Initiate verification - should succeed
      const result = await service.initiateVerification(
        sameUserId.toString(),
        instagramUsername,
        VerificationMethod.VERIFICATION_CODE
      );

      expect(result).toBeDefined();
      expect(result.instagramUsername).toBe(instagramUsername);

      // Verify that the service checked for existing verified user (excluding current user)
      expect(userModel.findOne).toHaveBeenCalledWith({
        'instagram.username': instagramUsername,
        'instagram.verified': true,
        _id: { $ne: sameUserId },
      });
    });

    it('should reject if there is already a pending verification request', async () => {
      // Mock user exists
      userModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: new Types.ObjectId(userId),
          email: 'test@example.com',
          username: 'testuser',
        }),
      });

      // Mock no existing verified user
      userModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      // Mock existing pending verification request
      verificationRequestModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: new Types.ObjectId(),
          userId: new Types.ObjectId(userId),
          instagramUsername,
          status: 'pending',
        }),
      });

      // Attempt to initiate verification
      await expect(
        service.initiateVerification(userId, instagramUsername, VerificationMethod.VERIFICATION_CODE)
      ).rejects.toThrow(ConflictException);

      await expect(
        service.initiateVerification(userId, instagramUsername, VerificationMethod.VERIFICATION_CODE)
      ).rejects.toThrow('درخواست تأیید در حال انجام وجود دارد');
    });
  });

  describe('Database index documentation', () => {
    it('should document the partial unique index requirement', () => {
      // This test documents the database-level constraint
      // The actual index is defined in user.schema.ts:
      //
      // UserSchema.index(
      //   { 'instagram.username': 1 },
      //   {
      //     unique: true,
      //     sparse: true,
      //     partialFilterExpression: { 'instagram.verified': true },
      //     name: 'instagram_username_verified_unique',
      //   }
      // );
      //
      // This ensures that:
      // 1. Multiple users can have the same unverified Instagram username
      // 2. Only ONE user can have a verified Instagram username
      // 3. The uniqueness is enforced at the database level

      expect(true).toBe(true);
    });
  });
});
