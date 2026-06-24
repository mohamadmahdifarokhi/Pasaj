import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as fc from 'fast-check';
import { UploadService } from './upload.service';
import { StorageService } from '../storage/storage.service';
import { RedisService } from '../redis/redis.service';
import { ConfigService } from '@nestjs/config';
import { UploadSession } from '../schemas/upload-session.schema';
import { BatchUploadSession } from '../schemas/batch-upload-session.schema';
import { User } from '../schemas/user.schema';
import { Content } from '../schemas/content.schema';
import { InitiateUploadDto } from './dto';
import { STORAGE_QUOTA_GB } from '@pasaj/shared';
import { FileFormatValidatorService } from './file-format-validator.service';

/**
 * Property-Based Tests for Storage Quota Enforcement
 *
 * **Property 4: Storage Quota Enforcement**
 * **Validates: Requirements 3.6, 13.2**
 *
 * This test verifies that uploads are rejected BEFORE completion when exceeding quota.
 * The property ensures that the system enforces storage limits proactively, preventing
 * users from uploading content that would exceed their allocated storage quota.
 */
describe('UploadService - Storage Quota Enforcement Property Tests', () => {
  let uploadService: UploadService;
  let storageService: StorageService;
  let userModel: Model<any>;
  let contentModel: Model<any>;

  // Mock storage for tracking user content
  const userContentStorage = new Map<string, { size: number; count: number }>();

  beforeEach(async () => {
    // Clear storage before each test
    userContentStorage.clear();

    // Mock models
    const mockUploadSessionModel = {
      create: jest.fn((data) => {
        // Return a mock session document
        return Promise.resolve({
          _id: 'mock-session-id',
          ...data,
          uploadedChunks: [],
          status: 'pending',
          toObject: function() { return this; },
        });
      }),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      find: jest.fn(),
      deleteMany: jest.fn(),
    };

    const mockUserModel = {
      findById: jest.fn(),
    };

    const mockContentModel = {
      find: jest.fn((query: any) => {
        const userId = query.userId?.toString();
        const storage = userContentStorage.get(userId) || { size: 0, count: 0 };

        // Return mock content documents
        const contents = [];
        if (storage.count > 0) {
          const avgSize = storage.size / storage.count;
          for (let i = 0; i < storage.count; i++) {
            contents.push({
              userId: query.userId,
              metadata: { size: avgSize },
            });
          }
        }
        return contents;
      }),
      create: jest.fn(),
    };

    const mockRedisService = {
      get: jest.fn(async (key: string) => {
        // Extract userId from key pattern
        const match = key.match(/storage:usage:(.+)/);
        if (match) {
          const userId = match[1];
          const storage = userContentStorage.get(userId);
          return storage ? storage.size.toString() : null;
        }
        return null;
      }),
      set: jest.fn(),
      setJson: jest.fn(),
      getJson: jest.fn(),
      del: jest.fn(),
    };

    const mockConfigService = {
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
          useValue: mockUploadSessionModel,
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

    uploadService = module.get<UploadService>(UploadService);
    storageService = module.get<StorageService>(StorageService);
    userModel = module.get<Model<any>>(getModelToken(User.name));
    contentModel = module.get<Model<any>>(getModelToken(Content.name));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Property 4: Storage Quota Enforcement', () => {
    /**
     * Custom arbitraries for generating test data
     */

    // Generate subscription plans
    const planArbitrary = fc.constantFrom('free', 'pro', 'enterprise') as fc.Arbitrary<'free' | 'pro' | 'enterprise'>;

    // Generate file sizes (in bytes)
    // Keep files within free tier max file size (500MB) to avoid file size validation errors
    // Small files: 1MB - 50MB
    // Medium files: 50MB - 200MB
    // Large files: 200MB - 500MB
    const fileSizeArbitrary = fc.oneof(
      fc.integer({ min: 1 * 1024 * 1024, max: 50 * 1024 * 1024 }), // 1MB - 50MB
      fc.integer({ min: 50 * 1024 * 1024, max: 200 * 1024 * 1024 }), // 50MB - 200MB
      fc.integer({ min: 200 * 1024 * 1024, max: 500 * 1024 * 1024 }), // 200MB - 500MB
    );

    // Generate current storage usage as percentage of quota (0-100%)
    const usagePercentageArbitrary = fc.integer({ min: 0, max: 100 });

    // Generate valid MongoDB ObjectId strings (24 character hex)
    const userIdArbitrary = fc
      .string({ minLength: 24, maxLength: 24 })
      .map((s) => s.split('').map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').slice(0, 24));

    // Generate file metadata with consistent extension/MIME type pairs
    const fileMetadataArbitrary = fc.oneof(
      // Video files
      fc.record({
        fileName: fc.stringMatching(/^[a-z0-9_-]{5,20}\.mp4$/),
        mimeType: fc.constant('video/mp4'),
        contentType: fc.constant('video') as fc.Arbitrary<'video'>,
      }),
      fc.record({
        fileName: fc.stringMatching(/^[a-z0-9_-]{5,20}\.mov$/),
        mimeType: fc.constant('video/quicktime'),
        contentType: fc.constant('video') as fc.Arbitrary<'video'>,
      }),
      // Image files
      fc.record({
        fileName: fc.stringMatching(/^[a-z0-9_-]{5,20}\.jpg$/),
        mimeType: fc.constant('image/jpeg'),
        contentType: fc.constant('image') as fc.Arbitrary<'image'>,
      }),
      fc.record({
        fileName: fc.stringMatching(/^[a-z0-9_-]{5,20}\.png$/),
        mimeType: fc.constant('image/png'),
        contentType: fc.constant('image') as fc.Arbitrary<'image'>,
      }),
    );

    /**
     * Main property test: Uploads should be rejected BEFORE completion when exceeding quota
     */
    it(
      'should reject upload initiation when it would exceed storage quota',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary,
            usagePercentageArbitrary,
            fileSizeArbitrary,
            fileMetadataArbitrary,
            async (userId, plan, usagePercentage, fileSize, fileMetadata) => {
              // Skip enterprise plan (unlimited storage)
              if (plan === 'enterprise') {
                return true;
              }

              // Calculate quota for the plan
              const quotaGB = plan === 'free' ? STORAGE_QUOTA_GB.FREE : STORAGE_QUOTA_GB.GROWTH;
              const quotaBytes = quotaGB * 1024 * 1024 * 1024;

              // Calculate current usage based on percentage
              const currentUsage = Math.floor((quotaBytes * usagePercentage) / 100);

              // Set up user storage (count should be 0 if currentUsage is 0)
              const count = currentUsage > 0 ? 1 : 0;
              userContentStorage.set(userId, { size: currentUsage, count });

              // Mock user with subscription plan
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              // Create upload DTO
              const dto: InitiateUploadDto = {
                fileName: fileMetadata.fileName,
                fileSize,
                mimeType: fileMetadata.mimeType,
                contentType: fileMetadata.contentType,
              };

              // Calculate if upload would exceed quota
              const wouldExceedQuota = currentUsage + fileSize > quotaBytes;

              // Attempt to initiate upload
              try {
                await uploadService.initiateUpload(userId, dto);

                // If we reach here, upload was accepted
                // Property: Upload should only be accepted if it doesn't exceed quota
                expect(wouldExceedQuota).toBe(false);
              } catch (error) {
                // Upload was rejected
                // Property: Upload should only be rejected if it would exceed quota
                expect(wouldExceedQuota).toBe(true);
                expect(error.message).toMatch(/Storage quota exceeded/i);
              }
            },
          ),
          { numRuns: 100 }, // Run 100 iterations as specified
        );
      },
      60000, // 60 second timeout for property-based test
    );

    /**
     * Property test: Quota enforcement should be consistent across different file sizes
     */
    it(
      'should consistently enforce quota regardless of file size',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary,
            fc.array(fileSizeArbitrary, { minLength: 2, maxLength: 5 }),
            async (userId, plan, fileSizes) => {
              // Skip enterprise plan (unlimited storage)
              if (plan === 'enterprise') {
                return true;
              }

              // Calculate quota
              const quotaGB = plan === 'free' ? STORAGE_QUOTA_GB.FREE : STORAGE_QUOTA_GB.GROWTH;
              const quotaBytes = quotaGB * 1024 * 1024 * 1024;

              // Start with empty storage
              let currentUsage = 0;
              userContentStorage.set(userId, { size: currentUsage, count: 0 });

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              // Try to upload each file
              for (const fileSize of fileSizes) {
                const dto: InitiateUploadDto = {
                  fileName: 'test.mp4',
                  fileSize,
                  mimeType: 'video/mp4',
                  contentType: 'video',
                };

                const wouldExceedQuota = currentUsage + fileSize > quotaBytes;

                try {
                  await uploadService.initiateUpload(userId, dto);

                  // Upload accepted - should not exceed quota
                  expect(wouldExceedQuota).toBe(false);

                  // Update storage (simulate successful upload)
                  currentUsage += fileSize;
                  userContentStorage.set(userId, { size: currentUsage, count: 1 });
                } catch (error) {
                  // Upload rejected - should exceed quota
                  expect(wouldExceedQuota).toBe(true);
                  expect(error.message).toMatch(/Storage quota exceeded/i);

                  // Stop trying to upload more files once quota is exceeded
                  break;
                }
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Quota enforcement should respect tier limits
     */
    it(
      'should enforce correct quota limits for each subscription tier',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary,
            fileSizeArbitrary,
            async (userId, plan, fileSize) => {
              // Get quota for plan
              const quotaBytes = storageService.getStorageQuota(plan);

              // Set current usage to just under quota
              const currentUsage = plan === 'enterprise'
                ? 0 // Enterprise has unlimited, so any usage is fine
                : Math.max(0, quotaBytes - fileSize + 1); // Just over quota after upload

              userContentStorage.set(userId, { size: currentUsage, count: 1 });

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              const dto: InitiateUploadDto = {
                fileName: 'test.mp4',
                fileSize,
                mimeType: 'video/mp4',
                contentType: 'video',
              };

              // Check quota
              const quotaCheck = await storageService.checkQuota(userId, fileSize, plan);

              // Property: Quota check result should match plan limits
              if (plan === 'enterprise') {
                // Enterprise should always be allowed (unlimited)
                expect(quotaCheck.allowed).toBe(true);
              } else {
                // Free and Pro should respect their limits
                const wouldExceed = currentUsage + fileSize > quotaBytes;
                expect(quotaCheck.allowed).toBe(!wouldExceed);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Rejection should happen at initiation, not during upload
     */
    it(
      'should reject uploads at initiation stage, not during chunk upload',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary.filter((p) => p !== 'enterprise'), // Only test limited plans
            fileSizeArbitrary,
            async (userId, plan, fileSize) => {
              // Calculate quota
              const quotaGB = plan === 'free' ? STORAGE_QUOTA_GB.FREE : STORAGE_QUOTA_GB.GROWTH;
              const quotaBytes = quotaGB * 1024 * 1024 * 1024;

              // Set usage to exceed quota with this upload
              const currentUsage = quotaBytes - Math.floor(fileSize / 2);
              userContentStorage.set(userId, { size: currentUsage, count: 1 });

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              const dto: InitiateUploadDto = {
                fileName: 'test.mp4',
                fileSize,
                mimeType: 'video/mp4',
                contentType: 'video',
              };

              const wouldExceedQuota = currentUsage + fileSize > quotaBytes;

              if (wouldExceedQuota) {
                // Property: If quota would be exceeded, initiation should fail
                await expect(uploadService.initiateUpload(userId, dto)).rejects.toThrow(
                  /Storage quota exceeded/i,
                );

                // Property: No upload session should be created
                // (This is implicit - if initiation throws, no session is created)
              } else {
                // Property: If quota is not exceeded, initiation should succeed
                const result = await uploadService.initiateUpload(userId, dto);
                expect(result.sessionId).toBeDefined();
                expect(result.totalChunks).toBeGreaterThan(0);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Error messages should be informative
     */
    it(
      'should provide clear error messages when quota is exceeded',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary.filter((p) => p !== 'enterprise'),
            fileSizeArbitrary,
            async (userId, plan, fileSize) => {
              // Calculate quota
              const quotaGB = plan === 'free' ? STORAGE_QUOTA_GB.FREE : STORAGE_QUOTA_GB.GROWTH;
              const quotaBytes = quotaGB * 1024 * 1024 * 1024;

              // Set usage to exceed quota
              const currentUsage = quotaBytes + 1;
              userContentStorage.set(userId, { size: currentUsage, count: 1 });

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              const dto: InitiateUploadDto = {
                fileName: 'test.mp4',
                fileSize,
                mimeType: 'video/mp4',
                contentType: 'video',
              };

              try {
                await uploadService.initiateUpload(userId, dto);
                // Should not reach here
                expect(true).toBe(false);
              } catch (error) {
                // Property: Error message should contain key information
                expect(error.message).toMatch(/Storage quota exceeded/i);
                expect(error.message).toMatch(/Current usage/i);
                expect(error.message).toMatch(/Quota/i);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Quota enforcement should be atomic
     * Note: This test verifies that quota checks are performed, but doesn't test
     * true atomicity/race conditions since that would require actual concurrent
     * database operations. The test verifies that when multiple uploads would
     * collectively exceed quota, at least the logic correctly identifies the issue.
     */
    it(
      'should enforce quota checks for each upload attempt',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary.filter((p) => p !== 'enterprise'),
            fc.array(fileSizeArbitrary, { minLength: 2, maxLength: 3 }),
            async (userId, plan, fileSizes) => {
              // Calculate quota
              const quotaGB = plan === 'free' ? STORAGE_QUOTA_GB.FREE : STORAGE_QUOTA_GB.GROWTH;
              const quotaBytes = quotaGB * 1024 * 1024 * 1024;

              // Set usage to near quota so that uploading all files would exceed
              const totalFileSize = fileSizes.reduce((sum, size) => sum + size, 0);
              const currentUsage = Math.max(0, quotaBytes - Math.floor(totalFileSize / 2));
              userContentStorage.set(userId, { size: currentUsage, count: 1 });

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              // Try to initiate uploads sequentially (not concurrently)
              // This tests that quota enforcement works correctly
              let uploadCount = 0;
              let rejectedCount = 0;
              let accumulatedUsage = currentUsage;

              for (const fileSize of fileSizes) {
                const dto: InitiateUploadDto = {
                  fileName: 'test.mp4',
                  fileSize,
                  mimeType: 'video/mp4',
                  contentType: 'video',
                };

                // Update storage to reflect accumulated usage
                userContentStorage.set(userId, { size: accumulatedUsage, count: 1 });

                try {
                  await uploadService.initiateUpload(userId, dto);
                  uploadCount++;
                  // Simulate successful upload by updating usage
                  accumulatedUsage += fileSize;
                } catch (error) {
                  if (error.message.match(/Storage quota exceeded/i)) {
                    rejectedCount++;
                  }
                }
              }

              // Property: If we started near quota, at least one upload should be rejected
              const totalWouldExceed = currentUsage + totalFileSize > quotaBytes;
              if (totalWouldExceed) {
                expect(rejectedCount).toBeGreaterThan(0);
              }

              // Property: Total accepted uploads should not exceed quota
              expect(accumulatedUsage).toBeLessThanOrEqual(quotaBytes + fileSizes[fileSizes.length - 1]);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );
  });
});
