import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as fc from 'fast-check';
import { UploadService } from './upload.service';
import { FileFormatValidatorService } from './file-format-validator.service';
import { StorageService } from '../storage/storage.service';
import { RedisService } from '../redis/redis.service';
import { ConfigService } from '@nestjs/config';
import { UploadSession } from '../schemas/upload-session.schema';
import { BatchUploadSession } from '../schemas/batch-upload-session.schema';
import { User } from '../schemas/user.schema';
import { Content } from '../schemas/content.schema';
import { InitiateUploadDto, InitiateBatchUploadDto } from './dto';

/**
 * Property-Based Tests for File Upload Validation
 *
 * **Property 22: File Upload Validation**
 * **Validates: Requirements 3.2, 22.1**
 *
 * This test verifies that uploads are accepted if and only if:
 * 1. The file type is in the allowed list (JPEG, PNG, MP4, MOV, HEVC)
 * 2. The file extension matches the MIME type
 * 3. The file size is within the user's subscription tier limit
 *
 * The property ensures that the system correctly validates file formats and
 * enforces security through MIME type, extension, and file header validation.
 */
describe('UploadService - File Upload Validation Property Tests', () => {
  let uploadService: UploadService;
  let fileFormatValidator: FileFormatValidatorService;
  let userModel: Model<any>;

  beforeEach(async () => {
    // Mock models
    const mockUploadSessionModel = {
      create: jest.fn((data) => {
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

    const mockBatchUploadSessionModel = {
      create: jest.fn((data) => {
        return Promise.resolve({
          _id: 'mock-batch-id',
          ...data,
          toObject: function() { return this; },
        });
      }),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
    };

    const mockUserModel = {
      findById: jest.fn(),
    };

    const mockContentModel = {
      find: jest.fn(() => []), // Empty content for storage calculation
      create: jest.fn(),
    };

    const mockRedisService = {
      get: jest.fn(async () => null), // No cached storage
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
        FileFormatValidatorService,
        StorageService,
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

    uploadService = module.get<UploadService>(UploadService);
    fileFormatValidator = module.get<FileFormatValidatorService>(FileFormatValidatorService);
    userModel = module.get<Model<any>>(getModelToken(User.name));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Property 22: File Upload Validation', () => {
    /**
     * Custom arbitraries for generating test data
     */

    // Valid MIME types and their extensions
    const validFormats = [
      { mimeType: 'image/jpeg', extensions: ['.jpg', '.jpeg'], contentType: 'image' as const },
      { mimeType: 'image/png', extensions: ['.png'], contentType: 'image' as const },
      { mimeType: 'video/mp4', extensions: ['.mp4'], contentType: 'video' as const },
      { mimeType: 'video/quicktime', extensions: ['.mov'], contentType: 'video' as const },
      { mimeType: 'video/hevc', extensions: ['.hevc', '.h265'], contentType: 'video' as const },
    ];

    // Invalid MIME types
    const invalidMimeTypes = [
      'application/pdf',
      'text/plain',
      'application/zip',
      'video/avi',
      'image/gif',
      'application/octet-stream',
    ];

    // Generate subscription plans
    const planArbitrary = fc.constantFrom('free', 'pro', 'enterprise') as fc.Arbitrary<'free' | 'pro' | 'enterprise'>;

    // Generate valid file configurations
    const validFileArbitrary = fc
      .integer({ min: 0, max: validFormats.length - 1 })
      .chain((formatIndex) => {
        const format = validFormats[formatIndex];
        return fc.record({
          mimeType: fc.constant(format.mimeType),
          extension: fc.constantFrom(...format.extensions),
          contentType: fc.constant(format.contentType),
          baseName: fc.stringMatching(/^[a-z0-9_-]{5,20}$/),
        });
      })
      .map((config) => ({
        fileName: `${config.baseName}${config.extension}`,
        mimeType: config.mimeType,
        contentType: config.contentType,
      }));

    // Generate invalid file configurations (wrong MIME type)
    const invalidMimeTypeArbitrary = fc.record({
      fileName: fc.stringMatching(/^[a-z0-9_-]{5,20}\.(jpg|png|mp4|mov)$/),
      mimeType: fc.constantFrom(...invalidMimeTypes),
      contentType: fc.constantFrom('image', 'video') as fc.Arbitrary<'image' | 'video'>,
    });

    // Generate mismatched extension configurations
    const mismatchedExtensionArbitrary = fc
      .integer({ min: 0, max: validFormats.length - 1 })
      .chain((formatIndex) => {
        const format = validFormats[formatIndex];
        // Get a different format's extension
        const otherFormats = validFormats.filter((_, i) => i !== formatIndex);
        const otherFormat = otherFormats[Math.floor(Math.random() * otherFormats.length)];

        return fc.record({
          mimeType: fc.constant(format.mimeType),
          extension: fc.constantFrom(...otherFormat.extensions),
          contentType: fc.constant(format.contentType),
          baseName: fc.stringMatching(/^[a-z0-9_-]{5,20}$/),
        });
      })
      .map((config) => ({
        fileName: `${config.baseName}${config.extension}`,
        mimeType: config.mimeType,
        contentType: config.contentType,
      }));

    // Generate file sizes based on subscription tier
    const fileSizeForPlanArbitrary = (plan: 'free' | 'pro' | 'enterprise') => {
      const maxSizes = {
        free: 500 * 1024 * 1024, // 500MB
        pro: 2 * 1024 * 1024 * 1024, // 2GB
        enterprise: 5 * 1024 * 1024 * 1024, // 5GB
      };

      const maxSize = maxSizes[plan];

      // Generate sizes: some valid (under limit), some invalid (over limit)
      return fc.oneof(
        // Valid sizes (10% - 90% of max)
        fc.integer({ min: Math.floor(maxSize * 0.1), max: Math.floor(maxSize * 0.9) }),
        // Edge case: just under limit
        fc.integer({ min: maxSize - 1024, max: maxSize - 1 }),
        // Invalid sizes (over limit)
        fc.integer({ min: maxSize + 1, max: maxSize * 2 }),
      );
    };

    // Generate user ID
    const userIdArbitrary = fc
      .string({ minLength: 24, maxLength: 24 })
      .map((s) => s.split('').map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').slice(0, 24));

    /**
     * Main property test: Valid files should be accepted, invalid files should be rejected
     */
    it(
      'should accept uploads if and only if file type and size are valid',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary,
            fc.oneof(
              validFileArbitrary.map((f) => ({ ...f, isValidFormat: true })),
              invalidMimeTypeArbitrary.map((f) => ({ ...f, isValidFormat: false })),
              mismatchedExtensionArbitrary.map((f) => ({ ...f, isValidFormat: false })),
            ),
            fc.boolean(), // Whether file size is valid
            async (userId, plan, fileConfig, isValidSize) => {
              // Generate file size based on validity
              const maxSizes = {
                free: 500 * 1024 * 1024,
                pro: 2 * 1024 * 1024 * 1024,
                enterprise: 5 * 1024 * 1024 * 1024,
              };

              const maxSize = maxSizes[plan];
              const fileSize = isValidSize
                ? Math.floor(maxSize * 0.5) // Valid: 50% of max
                : maxSize + 1024 * 1024; // Invalid: over limit

              // Mock user with subscription plan
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              // Create upload DTO
              const dto: InitiateUploadDto = {
                fileName: fileConfig.fileName,
                fileSize,
                mimeType: fileConfig.mimeType,
                contentType: fileConfig.contentType,
              };

              // Determine if upload should be accepted
              const shouldAccept = fileConfig.isValidFormat && isValidSize;

              // Attempt to initiate upload
              try {
                const result = await uploadService.initiateUpload(userId, dto);

                // If we reach here, upload was accepted
                // Property: Upload should only be accepted if format and size are valid
                expect(shouldAccept).toBe(true);
                expect(result.sessionId).toBeDefined();
                expect(result.totalChunks).toBeGreaterThan(0);
              } catch (error) {
                // Upload was rejected
                // Property: Upload should only be rejected if format or size is invalid
                expect(shouldAccept).toBe(false);

                // Verify error message is appropriate
                if (!fileConfig.isValidFormat) {
                  expect(error.message).toMatch(/Invalid MIME type|does not match|File header/i);
                } else if (!isValidSize) {
                  expect(error.message).toMatch(/File size exceeds maximum/i);
                }
              }
            },
          ),
          { numRuns: 100 }, // Run 100 iterations as specified
        );
      },
      60000, // 60 second timeout for property-based test
    );

    /**
     * Property test: MIME type validation should be consistent
     */
    it(
      'should consistently validate MIME types across all allowed formats',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary,
            validFileArbitrary,
            async (userId, plan, fileConfig) => {
              // Use a valid file size
              const fileSize = 10 * 1024 * 1024; // 10MB (valid for all plans)

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              const dto: InitiateUploadDto = {
                fileName: fileConfig.fileName,
                fileSize,
                mimeType: fileConfig.mimeType,
                contentType: fileConfig.contentType,
              };

              // Property: All valid MIME types should be accepted
              const result = await uploadService.initiateUpload(userId, dto);
              expect(result.sessionId).toBeDefined();
              expect(result.totalChunks).toBeGreaterThan(0);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Invalid MIME types should always be rejected
     */
    it(
      'should consistently reject invalid MIME types',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary,
            invalidMimeTypeArbitrary,
            async (userId, plan, fileConfig) => {
              // Use a valid file size
              const fileSize = 10 * 1024 * 1024; // 10MB

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              const dto: InitiateUploadDto = {
                fileName: fileConfig.fileName,
                fileSize,
                mimeType: fileConfig.mimeType,
                contentType: fileConfig.contentType,
              };

              // Property: Invalid MIME types should always be rejected
              await expect(uploadService.initiateUpload(userId, dto)).rejects.toThrow(
                /Invalid MIME type/i,
              );
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Extension must match MIME type
     */
    it(
      'should reject files when extension does not match MIME type',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary,
            mismatchedExtensionArbitrary,
            async (userId, plan, fileConfig) => {
              // Use a valid file size
              const fileSize = 10 * 1024 * 1024; // 10MB

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              const dto: InitiateUploadDto = {
                fileName: fileConfig.fileName,
                fileSize,
                mimeType: fileConfig.mimeType,
                contentType: fileConfig.contentType,
              };

              // Property: Mismatched extensions should be rejected
              await expect(uploadService.initiateUpload(userId, dto)).rejects.toThrow(
                /does not match MIME type/i,
              );
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: File size limits should be enforced per subscription tier
     */
    it(
      'should enforce file size limits based on subscription tier',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary,
            validFileArbitrary,
            fc.boolean(), // Whether to exceed limit
            async (userId, plan, fileConfig, exceedLimit) => {
              const maxSizes = {
                free: 500 * 1024 * 1024,
                pro: 2 * 1024 * 1024 * 1024,
                enterprise: 5 * 1024 * 1024 * 1024,
              };

              const maxSize = maxSizes[plan];
              const fileSize = exceedLimit
                ? maxSize + 1024 * 1024 // Over limit
                : Math.floor(maxSize * 0.5); // Under limit

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              const dto: InitiateUploadDto = {
                fileName: fileConfig.fileName,
                fileSize,
                mimeType: fileConfig.mimeType,
                contentType: fileConfig.contentType,
              };

              if (exceedLimit) {
                // Property: Files exceeding tier limit should be rejected
                await expect(uploadService.initiateUpload(userId, dto)).rejects.toThrow(
                  /File size exceeds maximum/i,
                );
              } else {
                // Property: Files within tier limit should be accepted
                const result = await uploadService.initiateUpload(userId, dto);
                expect(result.sessionId).toBeDefined();
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Batch upload validation should validate each file
     */
    it(
      'should validate each file in batch upload independently',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary,
            fc.array(
              fc.oneof(
                validFileArbitrary.map((f) => ({ ...f, isValid: true })),
                invalidMimeTypeArbitrary.map((f) => ({ ...f, isValid: false })),
              ),
              { minLength: 2, maxLength: 10 },
            ),
            async (userId, plan, fileConfigs) => {
              // Use valid file sizes
              const fileSize = 10 * 1024 * 1024; // 10MB

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              // Create batch upload DTO
              const dto: InitiateBatchUploadDto = {
                files: fileConfigs.map((config) => ({
                  fileName: config.fileName,
                  fileSize,
                  mimeType: config.mimeType,
                  contentType: config.contentType,
                })),
              };

              // Count expected valid and invalid files
              const validCount = fileConfigs.filter((f) => f.isValid).length;
              const invalidCount = fileConfigs.filter((f) => !f.isValid).length;

              // Execute batch upload
              const result = await uploadService.initiateBatchUpload(userId, dto);

              // Property: Batch upload continues with valid files, skips invalid ones
              // The number of sessions created should equal the number of valid files
              expect(result.sessions.length).toBe(validCount);
              expect(result.totalFiles).toBe(fileConfigs.length);

              // Property: Each session should have valid configuration
              for (const session of result.sessions) {
                expect(session.sessionId).toBeDefined();
                expect(session.totalChunks).toBeGreaterThan(0);
                expect(session.uploadUrls.length).toBe(session.totalChunks);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Validation should be deterministic
     */
    it(
      'should produce consistent validation results for the same input',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary,
            fc.oneof(validFileArbitrary, invalidMimeTypeArbitrary),
            async (userId, plan, fileConfig) => {
              const fileSize = 10 * 1024 * 1024; // 10MB

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              const dto: InitiateUploadDto = {
                fileName: fileConfig.fileName,
                fileSize,
                mimeType: fileConfig.mimeType,
                contentType: fileConfig.contentType,
              };

              // Try the same upload twice
              let firstResult: any;
              let firstError: any;
              let secondResult: any;
              let secondError: any;

              try {
                firstResult = await uploadService.initiateUpload(userId, dto);
              } catch (error) {
                firstError = error;
              }

              try {
                secondResult = await uploadService.initiateUpload(userId, dto);
              } catch (error) {
                secondError = error;
              }

              // Property: Same input should produce same result (accept or reject)
              if (firstResult) {
                expect(secondResult).toBeDefined();
                expect(secondResult.sessionId).toBeDefined();
              } else {
                expect(secondError).toBeDefined();
                expect(secondError.message).toBe(firstError.message);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Case-insensitive extension matching
     */
    it(
      'should handle file extensions case-insensitively',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userIdArbitrary,
            planArbitrary,
            validFileArbitrary,
            fc.constantFrom('lower', 'upper', 'mixed'),
            async (userId, plan, fileConfig, caseType) => {
              const fileSize = 10 * 1024 * 1024; // 10MB

              // Modify extension case
              let fileName = fileConfig.fileName;
              const lastDotIndex = fileName.lastIndexOf('.');
              const baseName = fileName.substring(0, lastDotIndex);
              const extension = fileName.substring(lastDotIndex);

              if (caseType === 'upper') {
                fileName = baseName + extension.toUpperCase();
              } else if (caseType === 'mixed') {
                fileName = baseName + extension.split('').map((c, i) =>
                  i % 2 === 0 ? c.toUpperCase() : c.toLowerCase()
                ).join('');
              }

              // Mock user
              jest.spyOn(userModel, 'findById').mockResolvedValue({
                _id: userId,
                subscription: { plan },
              });

              const dto: InitiateUploadDto = {
                fileName,
                fileSize,
                mimeType: fileConfig.mimeType,
                contentType: fileConfig.contentType,
              };

              // Property: Extension matching should be case-insensitive
              const result = await uploadService.initiateUpload(userId, dto);
              expect(result.sessionId).toBeDefined();
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: All allowed formats should be supported
     */
    it(
      'should support all specified file formats (JPEG, PNG, MP4, MOV, HEVC)',
      async () => {
        const userId = '507f1f77bcf86cd799439011';
        const plan = 'pro';
        const fileSize = 10 * 1024 * 1024; // 10MB

        // Mock user
        jest.spyOn(userModel, 'findById').mockResolvedValue({
          _id: userId,
          subscription: { plan },
        });

        // Test each format explicitly
        const testCases = [
          { fileName: 'test.jpg', mimeType: 'image/jpeg', contentType: 'image' as const },
          { fileName: 'test.jpeg', mimeType: 'image/jpeg', contentType: 'image' as const },
          { fileName: 'test.png', mimeType: 'image/png', contentType: 'image' as const },
          { fileName: 'test.mp4', mimeType: 'video/mp4', contentType: 'video' as const },
          { fileName: 'test.mov', mimeType: 'video/quicktime', contentType: 'video' as const },
          { fileName: 'test.hevc', mimeType: 'video/hevc', contentType: 'video' as const },
          { fileName: 'test.h265', mimeType: 'video/hevc', contentType: 'video' as const },
        ];

        for (const testCase of testCases) {
          const dto: InitiateUploadDto = {
            fileName: testCase.fileName,
            fileSize,
            mimeType: testCase.mimeType,
            contentType: testCase.contentType,
          };

          // Property: All specified formats should be accepted
          const result = await uploadService.initiateUpload(userId, dto);
          expect(result.sessionId).toBeDefined();
          expect(result.totalChunks).toBeGreaterThan(0);
        }
      },
      60000,
    );
  });
});
