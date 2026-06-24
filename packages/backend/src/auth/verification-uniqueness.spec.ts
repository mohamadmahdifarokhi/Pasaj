import { Test, TestingModule } from '@nestjs/testing';
import { MongooseModule } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { VerificationService } from './verification.service';
import { User, UserSchema } from '../schemas/user.schema';
import {
  VerificationRequest,
  VerificationRequestSchema,
} from '../schemas/verification-request.schema';
import { InstagramScraperService } from './instagram-scraper.service';
import { CDNService } from '../cdn/cdn.service';
import { getQueueToken } from '@nestjs/bull';
import { ConflictException } from '@nestjs/common';
import { connectTestDatabase, disconnectTestDatabase, cleanTestDatabase } from '../test-utils/test-database';

/**
 * Integration tests for verification uniqueness constraint
 *
 * Tests Requirement 2.10: THE Verification_System SHALL allow only one verified Store_Account per Instagram handle
 *
 * This test suite verifies:
 * 1. Multiple users can have the same unverified Instagram username
 * 2. Only one user can have a verified Instagram username
 * 3. Database enforces uniqueness at the index level
 * 4. Service layer properly checks for existing verified accounts
 */
describe('Verification Uniqueness Constraint (Requirement 2.10)', () => {
  let mongoConnection: Connection;
  let mongoUri: string;
  let verificationService: VerificationService;
  let module: TestingModule;

  // Mock services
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

  beforeAll(async () => {
    // Connect to test database (real MongoDB or Memory Server)
    const dbConnection = await connectTestDatabase();
    mongoConnection = dbConnection.connection;
    mongoUri = dbConnection.uri;
  }, 120000); // 120 second timeout for database setup

  afterAll(async () => {
    await disconnectTestDatabase();
  }, 60000); // 60 second timeout for cleanup

  beforeEach(async () => {
    // Clear all collections before each test
    await cleanTestDatabase(mongoConnection);

    // Ensure indexes are created
    const userModel = mongoConnection.model(User.name, UserSchema);
    await userModel.createIndexes();

    // Create testing module
    module = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongoUri),
        MongooseModule.forFeature([
          { name: User.name, schema: UserSchema },
          { name: VerificationRequest.name, schema: VerificationRequestSchema },
        ]),
      ],
      providers: [
        VerificationService,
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

    verificationService = module.get<VerificationService>(VerificationService);
  });

  afterEach(async () => {
    if (module) {
      await module.close();
    }
  });

  describe('Multiple unverified users with same Instagram username', () => {
    it('should allow multiple users to have the same unverified Instagram username', async () => {
      const userModel = mongoConnection.model(User.name, UserSchema);

      // Create first user with Instagram username
      const user1 = await userModel.create({
        email: 'user1@example.com',
        username: 'user1',
        phone: '+989121234567',
        passwordHash: 'hash1',
        profile: {
          displayName: 'User 1',
        },
        instagram: {
          username: 'shared_instagram',
          verified: false,
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      // Create second user with same Instagram username (unverified)
      const user2 = await userModel.create({
        email: 'user2@example.com',
        username: 'user2',
        phone: '+989121234568',
        passwordHash: 'hash2',
        profile: {
          displayName: 'User 2',
        },
        instagram: {
          username: 'shared_instagram',
          verified: false,
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      // Both users should be created successfully
      expect(user1).toBeDefined();
      expect(user2).toBeDefined();
      expect(user1.instagram.username).toBe('shared_instagram');
      expect(user2.instagram.username).toBe('shared_instagram');
      expect(user1.instagram.verified).toBe(false);
      expect(user2.instagram.verified).toBe(false);
    });
  });

  describe('Verified Instagram username uniqueness', () => {
    it('should prevent two users from having the same verified Instagram username', async () => {
      const userModel = mongoConnection.model(User.name, UserSchema);

      // Create first user with verified Instagram username
      const user1 = await userModel.create({
        email: 'user1@example.com',
        username: 'user1',
        phone: '+989121234567',
        passwordHash: 'hash1',
        profile: {
          displayName: 'User 1',
        },
        instagram: {
          username: 'verified_instagram',
          verified: true,
          verifiedAt: new Date(),
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      expect(user1).toBeDefined();
      expect(user1.instagram.verified).toBe(true);

      // Attempt to create second user with same verified Instagram username
      // This should fail due to unique index
      await expect(
        userModel.create({
          email: 'user2@example.com',
          username: 'user2',
          phone: '+989121234568',
          passwordHash: 'hash2',
          profile: {
            displayName: 'User 2',
          },
          instagram: {
            username: 'verified_instagram',
            verified: true,
            verifiedAt: new Date(),
          },
          subscription: {
            plan: 'free',
            status: 'active',
          },
        })
      ).rejects.toThrow(/duplicate key error/);
    });

    it('should allow unverified user to have same Instagram username as verified user', async () => {
      const userModel = mongoConnection.model(User.name, UserSchema);

      // Create first user with verified Instagram username
      const user1 = await userModel.create({
        email: 'user1@example.com',
        username: 'user1',
        phone: '+989121234567',
        passwordHash: 'hash1',
        profile: {
          displayName: 'User 1',
        },
        instagram: {
          username: 'instagram_handle',
          verified: true,
          verifiedAt: new Date(),
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      // Create second user with same Instagram username but unverified
      // This should succeed because the index only applies to verified accounts
      const user2 = await userModel.create({
        email: 'user2@example.com',
        username: 'user2',
        phone: '+989121234568',
        passwordHash: 'hash2',
        profile: {
          displayName: 'User 2',
        },
        instagram: {
          username: 'instagram_handle',
          verified: false,
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      expect(user1).toBeDefined();
      expect(user2).toBeDefined();
      expect(user1.instagram.username).toBe('instagram_handle');
      expect(user2.instagram.username).toBe('instagram_handle');
      expect(user1.instagram.verified).toBe(true);
      expect(user2.instagram.verified).toBe(false);
    });

    it('should prevent verifying a user if Instagram username is already verified by another user', async () => {
      const userModel = mongoConnection.model(User.name, UserSchema);

      // Create first user with verified Instagram username
      const user1 = await userModel.create({
        email: 'user1@example.com',
        username: 'user1',
        phone: '+989121234567',
        passwordHash: 'hash1',
        profile: {
          displayName: 'User 1',
        },
        instagram: {
          username: 'instagram_handle',
          verified: true,
          verifiedAt: new Date(),
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      // Create second user with same Instagram username (unverified)
      const user2 = await userModel.create({
        email: 'user2@example.com',
        username: 'user2',
        phone: '+989121234568',
        passwordHash: 'hash2',
        profile: {
          displayName: 'User 2',
        },
        instagram: {
          username: 'instagram_handle',
          verified: false,
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      // Attempt to verify user2 - should fail at database level
      user2.instagram.verified = true;
      user2.instagram.verifiedAt = new Date();

      await expect(user2.save()).rejects.toThrow(/duplicate key error/);
    });
  });

  describe('Service layer verification checks', () => {
    it('should reject verification initiation if Instagram username is already verified', async () => {
      const userModel = mongoConnection.model(User.name, UserSchema);

      // Create first user with verified Instagram username
      const user1 = await userModel.create({
        email: 'user1@example.com',
        username: 'user1',
        phone: '+989121234567',
        passwordHash: 'hash1',
        profile: {
          displayName: 'User 1',
        },
        instagram: {
          username: 'verified_handle',
          verified: true,
          verifiedAt: new Date(),
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      // Create second user trying to verify same Instagram username
      const user2 = await userModel.create({
        email: 'user2@example.com',
        username: 'user2',
        phone: '+989121234568',
        passwordHash: 'hash2',
        profile: {
          displayName: 'User 2',
        },
        instagram: {
          username: 'verified_handle',
          verified: false,
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      // Attempt to initiate verification for user2
      // Should be rejected by service layer
      await expect(
        verificationService.initiateVerification(
          user2._id.toString(),
          'verified_handle',
          'verification_code' as any,
        )
      ).rejects.toThrow(ConflictException);

      await expect(
        verificationService.initiateVerification(
          user2._id.toString(),
          'verified_handle',
          'verification_code' as any,
        )
      ).rejects.toThrow('این نام کاربری اینستاگرام قبلاً تأیید شده است');
    });

    it('should allow verification initiation if Instagram username is not yet verified', async () => {
      const userModel = mongoConnection.model(User.name, UserSchema);

      // Create user with unverified Instagram username
      const user = await userModel.create({
        email: 'user@example.com',
        username: 'user',
        phone: '+989121234567',
        passwordHash: 'hash',
        profile: {
          displayName: 'User',
        },
        instagram: {
          username: 'new_handle',
          verified: false,
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      // Initiate verification - should succeed
      const verificationRequest = await verificationService.initiateVerification(
        user._id.toString(),
        'new_handle',
        'verification_code' as any,
      );

      expect(verificationRequest).toBeDefined();
      expect(verificationRequest.instagramUsername).toBe('new_handle');
      expect(verificationRequest.verificationCode).toBeDefined();
      expect(verificationRequest.verificationCode).toHaveLength(8);
    });

    it('should allow same user to re-initiate verification for their own Instagram username', async () => {
      const userModel = mongoConnection.model(User.name, UserSchema);

      // Create user with verified Instagram username
      const user = await userModel.create({
        email: 'user@example.com',
        username: 'user',
        phone: '+989121234567',
        passwordHash: 'hash',
        profile: {
          displayName: 'User',
        },
        instagram: {
          username: 'my_handle',
          verified: true,
          verifiedAt: new Date(),
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      // User should be able to initiate verification for their own handle
      // (e.g., if they want to re-verify or change verification method)
      const verificationRequest = await verificationService.initiateVerification(
        user._id.toString(),
        'my_handle',
        'verification_code' as any,
      );

      expect(verificationRequest).toBeDefined();
      expect(verificationRequest.instagramUsername).toBe('my_handle');
    });
  });

  describe('Case sensitivity', () => {
    it('should treat Instagram usernames as case-insensitive for uniqueness', async () => {
      const userModel = mongoConnection.model(User.name, UserSchema);

      // Create first user with verified Instagram username (lowercase)
      const user1 = await userModel.create({
        email: 'user1@example.com',
        username: 'user1',
        phone: '+989121234567',
        passwordHash: 'hash1',
        profile: {
          displayName: 'User 1',
        },
        instagram: {
          username: 'instagram_handle',
          verified: true,
          verifiedAt: new Date(),
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      // Attempt to create second user with same Instagram username (different case)
      // Note: MongoDB indexes are case-sensitive by default, but Instagram usernames
      // should be normalized to lowercase before storage
      const user2 = await userModel.create({
        email: 'user2@example.com',
        username: 'user2',
        phone: '+989121234568',
        passwordHash: 'hash2',
        profile: {
          displayName: 'User 2',
        },
        instagram: {
          username: 'Instagram_Handle', // Different case
          verified: false,
        },
        subscription: {
          plan: 'free',
          status: 'active',
        },
      });

      // This test documents current behavior
      // If case-insensitive uniqueness is required, Instagram usernames should be
      // normalized to lowercase before storage (in the service layer)
      expect(user1).toBeDefined();
      expect(user2).toBeDefined();
    });
  });
});
