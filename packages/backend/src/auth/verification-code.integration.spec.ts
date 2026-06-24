import { Test, TestingModule } from '@nestjs/testing';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { VerificationService } from './verification.service';
import { InstagramScraperService } from './instagram-scraper.service';
import { CDNService } from '../cdn/cdn.service';
import { User, UserSchema } from '../schemas/user.schema';
import { VerificationRequest, VerificationRequestSchema, VerificationMethod } from '../schemas/verification-request.schema';
import { Connection } from 'mongoose';
import { connectTestDatabase, disconnectTestDatabase } from '../test-utils/test-database';

// Mock cheerio to avoid undici issues in test environment
jest.mock('cheerio', () => ({
  load: jest.fn(() => ({
    html: jest.fn(),
  })),
}));

/**
 * Integration tests for verification code validation
 * Requirements: 2.5, 2.6, 2.7
 *
 * These tests verify that the verification code validation system works correctly
 * for Instagram stories, posts, and bio links.
 */
describe('Verification Code Validation Integration', () => {
  let mongoConnection: Connection;
  let mongoUri: string;
  let verificationService: VerificationService;
  let instagramScraperService: InstagramScraperService;
  let testUserId: string;

  beforeAll(async () => {
    // Connect to test database (real MongoDB or Memory Server)
    const dbConnection = await connectTestDatabase();
    mongoConnection = dbConnection.connection;
    mongoUri = dbConnection.uri;

    // Mock CDNService
    const mockCDNService = {
      uploadFile: jest.fn(),
      deleteFile: jest.fn(),
      getFileUrl: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot(),
        MongooseModule.forRoot(mongoUri),
        MongooseModule.forFeature([
          { name: User.name, schema: UserSchema },
          { name: VerificationRequest.name, schema: VerificationRequestSchema },
        ]),
      ],
      providers: [
        VerificationService,
        InstagramScraperService,
        {
          provide: CDNService,
          useValue: mockCDNService,
        },
      ],
    }).compile();

    verificationService = module.get<VerificationService>(VerificationService);
    instagramScraperService = module.get<InstagramScraperService>(InstagramScraperService);

    // Create a test user
    const userModel = mongoConnection.model(User.name, UserSchema);
    const testUser = await userModel.create({
      email: 'test@example.com',
      username: 'testuser',
      phone: '+989123456789',
      passwordHash: 'hashedpassword',
      profile: {
        displayName: 'Test User',
      },
      instagram: {
        verified: false,
      },
      subscription: {
        plan: 'free',
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      settings: {
        language: 'fa',
        timezone: 'Asia/Tehran',
        notifications: {
          email: true,
          push: false,
          sms: false,
        },
      },
    });

    testUserId = testUser._id.toString();
  }, 120000); // 120 second timeout for database setup

  afterAll(async () => {
    await disconnectTestDatabase();
  }, 60000); // 60 second timeout for cleanup

  afterEach(async () => {
    // Clean up verification requests after each test
    const verificationRequestModel = mongoConnection.model(
      VerificationRequest.name,
      VerificationRequestSchema,
    );
    await verificationRequestModel.deleteMany({});
  });

  describe('Post Verification', () => {
    it('should create verification request with code for post method', async () => {
      const instagramUsername = 'testinstagram';

      const request = await verificationService.initiateVerification(
        testUserId,
        instagramUsername,
        VerificationMethod.VERIFICATION_CODE,
      );

      expect(request).toBeDefined();
      expect(request.verificationCode).toBeDefined();
      expect(request.verificationCode).toHaveLength(8);
      expect(request.method).toBe(VerificationMethod.VERIFICATION_CODE);
      expect(request.instagramUsername).toBe(instagramUsername);
    });

    it('should check post verification and update status', async () => {
      const instagramUsername = 'testinstagram';

      // Create verification request
      const request = await verificationService.initiateVerification(
        testUserId,
        instagramUsername,
        VerificationMethod.VERIFICATION_CODE,
      );

      const requestId = (request as any)._id.toString();

      // Mock the Instagram scraper to return true
      jest.spyOn(instagramScraperService, 'validatePostVerification').mockResolvedValue(true);

      // Check verification
      const result = await verificationService.checkPostVerification(requestId);

      expect(result).toBe(true);

      // Verify that the request was updated
      const updatedRequest = await verificationService.getVerificationRequest(requestId);
      expect(updatedRequest.status).toBe('completed');
      expect(updatedRequest.verifiedAt).toBeDefined();

      // Verify that the user's Instagram account is marked as verified
      const userModel = mongoConnection.model(User.name, UserSchema);
      const user = await userModel.findById(testUserId);
      expect(user?.instagram.verified).toBe(true);
      expect(user?.instagram.verifiedAt).toBeDefined();
    });

    it('should fail verification when code is not found', async () => {
      const instagramUsername = 'testinstagram';

      // Create verification request
      const request = await verificationService.initiateVerification(
        testUserId,
        instagramUsername,
        VerificationMethod.VERIFICATION_CODE,
      );

      const requestId = (request as any)._id.toString();

      // Mock the Instagram scraper to return false
      jest.spyOn(instagramScraperService, 'validatePostVerification').mockResolvedValue(false);

      // Check verification
      const result = await verificationService.checkPostVerification(requestId);

      expect(result).toBe(false);

      // Verify that the request status is still pending
      const updatedRequest = await verificationService.getVerificationRequest(requestId);
      expect(updatedRequest.status).toBe('pending');
      expect(updatedRequest.verifiedAt).toBeUndefined();
    });

    it('should complete verification within 120 seconds requirement', async () => {
      const instagramUsername = 'testinstagram';

      // Create verification request
      const request = await verificationService.initiateVerification(
        testUserId,
        instagramUsername,
        VerificationMethod.VERIFICATION_CODE,
      );

      const requestId = (request as any)._id.toString();
      const startTime = Date.now();

      // Mock the Instagram scraper to return true
      jest.spyOn(instagramScraperService, 'validatePostVerification').mockResolvedValue(true);

      // Check verification
      await verificationService.checkPostVerification(requestId);

      const elapsedTime = Date.now() - startTime;

      // Requirement 2.5: Complete verification within 120 seconds
      expect(elapsedTime).toBeLessThan(120000);
    });
  });

  describe('Bio Link Verification', () => {
    it('should create verification request with URL for bio link method', async () => {
      const instagramUsername = 'testinstagram';

      const request = await verificationService.initiateVerification(
        testUserId,
        instagramUsername,
        VerificationMethod.BIO_LINK,
      );

      expect(request).toBeDefined();
      expect(request.verificationUrl).toBeDefined();
      expect(request.verificationUrl).toContain('/verify/');
      expect(request.method).toBe(VerificationMethod.BIO_LINK);
    });

    it('should check bio verification and update status', async () => {
      const instagramUsername = 'testinstagram';

      // Create verification request
      const request = await verificationService.initiateVerification(
        testUserId,
        instagramUsername,
        VerificationMethod.BIO_LINK,
      );

      const requestId = (request as any)._id.toString();

      // Mock the Instagram scraper to return true
      jest.spyOn(instagramScraperService, 'validateBioVerification').mockResolvedValue(true);

      // Check verification
      const result = await verificationService.checkBioVerification(requestId);

      expect(result).toBe(true);

      // Verify that the request was updated
      const updatedRequest = await verificationService.getVerificationRequest(requestId);
      expect(updatedRequest.status).toBe('completed');
      expect(updatedRequest.verifiedAt).toBeDefined();
    });

    it('should complete bio verification within 120 seconds requirement', async () => {
      const instagramUsername = 'testinstagram';

      // Create verification request
      const request = await verificationService.initiateVerification(
        testUserId,
        instagramUsername,
        VerificationMethod.BIO_LINK,
      );

      const requestId = (request as any)._id.toString();
      const startTime = Date.now();

      // Mock the Instagram scraper to return true
      jest.spyOn(instagramScraperService, 'validateBioVerification').mockResolvedValue(true);

      // Check verification
      await verificationService.checkBioVerification(requestId);

      const elapsedTime = Date.now() - startTime;

      // Requirement 2.7: Complete verification within 120 seconds
      expect(elapsedTime).toBeLessThan(120000);
    });
  });

  describe('Unified checkVerificationCode method', () => {
    it('should route to correct verification method', async () => {
      const instagramUsername = 'testinstagram';

      // Create verification request for post
      const request = await verificationService.initiateVerification(
        testUserId,
        instagramUsername,
        VerificationMethod.VERIFICATION_CODE,
      );

      const requestId = (request as any)._id.toString();

      // Mock the Instagram scraper
      const postSpy = jest.spyOn(instagramScraperService, 'validatePostVerification').mockResolvedValue(true);

      // Check verification using unified method
      const result = await verificationService.checkVerificationCode(requestId, 'post');

      expect(result).toBe(true);
      expect(postSpy).toHaveBeenCalled();
    });

    it('should handle bio method correctly', async () => {
      const instagramUsername = 'testinstagram';

      // Create verification request for bio
      const request = await verificationService.initiateVerification(
        testUserId,
        instagramUsername,
        VerificationMethod.BIO_LINK,
      );

      const requestId = (request as any)._id.toString();

      // Mock the Instagram scraper
      const bioSpy = jest.spyOn(instagramScraperService, 'validateBioVerification').mockResolvedValue(true);

      // Check verification using unified method
      const result = await verificationService.checkVerificationCode(requestId, 'bio');

      expect(result).toBe(true);
      expect(bioSpy).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle expired verification requests', async () => {
      const instagramUsername = 'testinstagram';

      // Create verification request
      const request = await verificationService.initiateVerification(
        testUserId,
        instagramUsername,
        VerificationMethod.VERIFICATION_CODE,
      );

      const requestId = (request as any)._id.toString();

      // Manually expire the request
      const verificationRequestModel = mongoConnection.model(
        VerificationRequest.name,
        VerificationRequestSchema,
      );
      await verificationRequestModel.findByIdAndUpdate(requestId, {
        expiresAt: new Date(Date.now() - 1000), // Expired 1 second ago
      });

      // Mock the Instagram scraper
      jest.spyOn(instagramScraperService, 'validatePostVerification').mockResolvedValue(true);

      // Check verification should throw error
      await expect(verificationService.checkPostVerification(requestId)).rejects.toThrow(
        'درخواست تأیید منقضی شده است',
      );
    });

    it('should handle scraper errors gracefully', async () => {
      const instagramUsername = 'testinstagram';

      // Create verification request
      const request = await verificationService.initiateVerification(
        testUserId,
        instagramUsername,
        VerificationMethod.VERIFICATION_CODE,
      );

      const requestId = (request as any)._id.toString();

      // Mock the Instagram scraper to throw error
      jest.spyOn(instagramScraperService, 'validatePostVerification').mockRejectedValue(
        new Error('Network error'),
      );

      // Check verification should return false (not throw)
      const result = await verificationService.checkPostVerification(requestId);

      expect(result).toBe(false);
    });
  });
});
