import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as fc from 'fast-check';
import { StorageService } from '../storage/storage.service';
import { Content, ContentDocument } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';

/**
 * Property-Based Tests for Storage Usage Calculation Accuracy
 *
 * **Property 13: Usage Calculation Accuracy**
 * **Validates: Requirements 13.9**
 *
 * This test verifies that the storage usage calculation service correctly sums
 * all content file sizes for a user:
 * 1. For any set of content items, calculated usage equals sum of all sizes
 * 2. Empty content list results in zero usage
 * 3. Single content item usage equals its size
 * 4. Multiple content items usage equals sum of all sizes
 * 5. Calculation is consistent regardless of content order
 *
 * The property ensures that the storage usage calculation is accurate and
 * matches the requirement: "THE Pasaj_Platform SHALL calculate and display
 * current storage usage as percentage of Storage_Quota"
 */
describe('StorageService - Usage Calculation Accuracy Property Tests', () => {
  let storageService: StorageService;
  let contentModel: Model<ContentDocument>;
  let redisService: RedisService;

  // In-memory storage for testing
  let contentStorage: Map<string, ContentDocument[]>;

  beforeEach(async () => {
    // Reset in-memory storage
    contentStorage = new Map();

    // Mock Content Model
    const mockContentModel = {
      find: jest.fn((query: any) => {
        const userId = query.userId?.toString();
        const contents = contentStorage.get(userId) || [];
        return Promise.resolve(contents);
      }),
    };

    // Mock Redis Service
    const mockRedisService = {
      get: jest.fn(() => Promise.resolve(null)), // Always miss cache for testing
      set: jest.fn(() => Promise.resolve('OK')),
      del: jest.fn(() => Promise.resolve(1)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
        {
          provide: getModelToken(Content.name),
          useValue: mockContentModel,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    storageService = module.get<StorageService>(StorageService);
    contentModel = module.get<Model<ContentDocument>>(getModelToken(Content.name));
    redisService = module.get<RedisService>(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Helper function to create a mock content item
   */
  const createMockContent = (
    userId: string,
    size: number,
    type: 'video' | 'image' = 'video',
  ): ContentDocument => {
    return {
      _id: new Types.ObjectId(),
      userId: new Types.ObjectId(userId),
      type,
      title: `Test Content ${Math.random()}`,
      source: 'upload',
      media: {
        original: {
          url: 'https://example.com/video.mp4',
          cdnUrl: 'https://cdn.example.com/video.mp4',
          size,
        },
        thumbnail: 'https://cdn.example.com/thumb.jpg',
      },
      metadata: {
        size,
        resolution: { width: 1920, height: 1080 },
        format: 'mp4',
      },
      products: [],
      tags: [],
      status: 'ready',
      visibility: 'public',
      analytics: {
        views: 0,
        uniqueViews: 0,
      },
      errorHistory: [],
    } as ContentDocument;
  };

  describe('Property 13: Usage Calculation Accuracy', () => {
    /**
     * Custom arbitraries for generating test data
     */

    // Generate valid MongoDB ObjectId strings
    const objectIdArbitrary = fc
      .string({ minLength: 24, maxLength: 24 })
      .map((s) =>
        s
          .split('')
          .map((c) => c.charCodeAt(0).toString(16).padStart(2, '0'))
          .join('')
          .slice(0, 24),
      );

    // Generate file sizes (in bytes)
    // Range: 1 byte to 5 GB (5 * 1024 * 1024 * 1024)
    const fileSizeArbitrary = fc.integer({ min: 1, max: 5 * 1024 * 1024 * 1024 });

    // Generate arrays of file sizes
    const fileSizesArbitrary = fc.array(fileSizeArbitrary, { minLength: 0, maxLength: 50 });

    // Generate content type
    const contentTypeArbitrary = fc.constantFrom<'video' | 'image'>('video', 'image');

    /**
     * Main property test: Calculated usage equals sum of all content sizes
     */
    it(
      'should calculate usage as exact sum of all content sizes',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            fileSizesArbitrary,
            async (userId, fileSizes) => {
              // Create content items with the specified sizes
              const contents = fileSizes.map((size) => createMockContent(userId, size));
              contentStorage.set(userId, contents);

              // Calculate expected usage (sum of all sizes)
              const expectedUsage = fileSizes.reduce((sum, size) => sum + size, 0);

              // Calculate actual usage
              const actualUsage = await storageService.calculateStorageUsage(userId);

              // Property: Calculated usage must equal sum of all content sizes
              expect(actualUsage).toBe(expectedUsage);
            },
          ),
          { numRuns: 100 }, // Run 100 iterations as specified
        );
      },
      60000, // 60 second timeout for property-based test
    );

    /**
     * Property test: Empty content list results in zero usage
     */
    it(
      'should return zero usage for users with no content',
      async () => {
        await fc.assert(
          fc.asyncProperty(objectIdArbitrary, async (userId) => {
            // Set empty content list
            contentStorage.set(userId, []);

            // Calculate usage
            const usage = await storageService.calculateStorageUsage(userId);

            // Property: Empty content list should result in zero usage
            expect(usage).toBe(0);
          }),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Single content item usage equals its size
     */
    it(
      'should calculate usage equal to file size for single content item',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            fileSizeArbitrary,
            async (userId, fileSize) => {
              // Create single content item
              const content = createMockContent(userId, fileSize);
              contentStorage.set(userId, [content]);

              // Calculate usage
              const usage = await storageService.calculateStorageUsage(userId);

              // Property: Usage should equal the single file size
              expect(usage).toBe(fileSize);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Usage calculation is commutative (order doesn't matter)
     */
    it(
      'should calculate same usage regardless of content order',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            fileSizesArbitrary,
            async (userId, fileSizes) => {
              // Skip if less than 2 items (order doesn't matter)
              fc.pre(fileSizes.length >= 2);

              // Create content items in original order
              const contentsOriginal = fileSizes.map((size) => createMockContent(userId, size));
              contentStorage.set(userId, contentsOriginal);
              const usageOriginal = await storageService.calculateStorageUsage(userId);

              // Create content items in reversed order
              const contentsReversed = [...fileSizes]
                .reverse()
                .map((size) => createMockContent(userId, size));
              contentStorage.set(userId, contentsReversed);
              const usageReversed = await storageService.calculateStorageUsage(userId);

              // Property: Usage should be the same regardless of order
              expect(usageOriginal).toBe(usageReversed);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Usage is additive (adding content increases usage by exact amount)
     */
    it(
      'should increase usage by exact file size when adding content',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            fileSizesArbitrary,
            fileSizeArbitrary,
            async (userId, initialSizes, newSize) => {
              // Create initial content
              const initialContents = initialSizes.map((size) => createMockContent(userId, size));
              contentStorage.set(userId, initialContents);
              const initialUsage = await storageService.calculateStorageUsage(userId);

              // Add new content
              const newContent = createMockContent(userId, newSize);
              const updatedContents = [...initialContents, newContent];
              contentStorage.set(userId, updatedContents);
              const updatedUsage = await storageService.calculateStorageUsage(userId);

              // Property: New usage should equal old usage plus new file size
              expect(updatedUsage).toBe(initialUsage + newSize);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Usage is subtractive (removing content decreases usage by exact amount)
     */
    it(
      'should decrease usage by exact file size when removing content',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            fileSizesArbitrary,
            async (userId, fileSizes) => {
              // Skip if empty
              fc.pre(fileSizes.length > 0);

              // Create initial content
              const initialContents = fileSizes.map((size) => createMockContent(userId, size));
              contentStorage.set(userId, initialContents);
              const initialUsage = await storageService.calculateStorageUsage(userId);

              // Remove last content item
              const removedSize = fileSizes[fileSizes.length - 1];
              const updatedContents = initialContents.slice(0, -1);
              contentStorage.set(userId, updatedContents);
              const updatedUsage = await storageService.calculateStorageUsage(userId);

              // Property: New usage should equal old usage minus removed file size
              expect(updatedUsage).toBe(initialUsage - removedSize);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Usage calculation is consistent across multiple calls
     */
    it(
      'should return consistent results for repeated calculations',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            fileSizesArbitrary,
            async (userId, fileSizes) => {
              // Create content items
              const contents = fileSizes.map((size) => createMockContent(userId, size));
              contentStorage.set(userId, contents);

              // Calculate usage multiple times
              const usage1 = await storageService.calculateStorageUsage(userId);
              const usage2 = await storageService.calculateStorageUsage(userId);
              const usage3 = await storageService.calculateStorageUsage(userId);

              // Property: All calculations should return the same result
              expect(usage1).toBe(usage2);
              expect(usage2).toBe(usage3);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Usage is non-negative
     */
    it(
      'should always return non-negative usage',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            fileSizesArbitrary,
            async (userId, fileSizes) => {
              // Create content items
              const contents = fileSizes.map((size) => createMockContent(userId, size));
              contentStorage.set(userId, contents);

              // Calculate usage
              const usage = await storageService.calculateStorageUsage(userId);

              // Property: Usage should never be negative
              expect(usage).toBeGreaterThanOrEqual(0);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Content type doesn't affect size calculation
     */
    it(
      'should calculate usage correctly regardless of content type',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            fileSizeArbitrary,
            contentTypeArbitrary,
            async (userId, fileSize, contentType) => {
              // Create content with specified type
              const content = createMockContent(userId, fileSize, contentType);
              contentStorage.set(userId, [content]);

              // Calculate usage
              const usage = await storageService.calculateStorageUsage(userId);

              // Property: Usage should equal file size regardless of type
              expect(usage).toBe(fileSize);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Mixed content types are summed correctly
     */
    it(
      'should sum mixed video and image content correctly',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            fileSizesArbitrary,
            async (userId, fileSizes) => {
              // Create mixed content (alternating video and image)
              const contents = fileSizes.map((size, index) => {
                const type = index % 2 === 0 ? 'video' : 'image';
                return createMockContent(userId, size, type);
              });
              contentStorage.set(userId, contents);

              // Calculate expected usage
              const expectedUsage = fileSizes.reduce((sum, size) => sum + size, 0);

              // Calculate actual usage
              const actualUsage = await storageService.calculateStorageUsage(userId);

              // Property: Mixed content types should be summed correctly
              expect(actualUsage).toBe(expectedUsage);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Large file sizes are handled correctly
     */
    it(
      'should handle large file sizes without overflow',
      async () => {
        await fc.assert(
          fc.asyncProperty(objectIdArbitrary, async (userId) => {
            // Create content with large file sizes (close to 5GB each)
            const largeSize = 5 * 1024 * 1024 * 1024 - 1; // Just under 5GB
            const contents = [
              createMockContent(userId, largeSize),
              createMockContent(userId, largeSize),
            ];
            contentStorage.set(userId, contents);

            // Calculate usage
            const usage = await storageService.calculateStorageUsage(userId);

            // Property: Should handle large numbers without overflow
            expect(usage).toBe(largeSize * 2);
            expect(usage).toBeGreaterThan(0);
            expect(Number.isSafeInteger(usage)).toBe(true);
          }),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Usage calculation is independent of user ID
     */
    it(
      'should calculate usage independently for different users',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            fileSizesArbitrary,
            fileSizesArbitrary,
            async (userId1, userId2, sizes1, sizes2) => {
              // Ensure different user IDs
              fc.pre(userId1 !== userId2);

              // Create content for user 1
              const contents1 = sizes1.map((size) => createMockContent(userId1, size));
              contentStorage.set(userId1, contents1);

              // Create content for user 2
              const contents2 = sizes2.map((size) => createMockContent(userId2, size));
              contentStorage.set(userId2, contents2);

              // Calculate usage for both users
              const usage1 = await storageService.calculateStorageUsage(userId1);
              const usage2 = await storageService.calculateStorageUsage(userId2);

              // Calculate expected usage
              const expectedUsage1 = sizes1.reduce((sum, size) => sum + size, 0);
              const expectedUsage2 = sizes2.reduce((sum, size) => sum + size, 0);

              // Property: Each user's usage should be calculated independently
              expect(usage1).toBe(expectedUsage1);
              expect(usage2).toBe(expectedUsage2);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Zero-sized content items don't affect usage
     */
    it(
      'should handle zero-sized content items correctly',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            fileSizesArbitrary,
            async (userId, fileSizes) => {
              // Add some zero-sized items
              const sizesWithZeros = [...fileSizes, 0, 0, 0];

              // Create content items
              const contents = sizesWithZeros.map((size) => createMockContent(userId, size));
              contentStorage.set(userId, contents);

              // Calculate expected usage (zeros don't contribute)
              const expectedUsage = fileSizes.reduce((sum, size) => sum + size, 0);

              // Calculate actual usage
              const actualUsage = await storageService.calculateStorageUsage(userId);

              // Property: Zero-sized items should not affect total usage
              expect(actualUsage).toBe(expectedUsage);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Associativity of addition (grouping doesn't matter)
     */
    it(
      'should calculate usage correctly regardless of how sizes are grouped',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            fileSizesArbitrary,
            async (userId, fileSizes) => {
              // Skip if less than 3 items
              fc.pre(fileSizes.length >= 3);

              // Calculate in different groupings
              const total1 = fileSizes.reduce((sum, size) => sum + size, 0);

              // Group first two, then add rest
              const firstTwo = fileSizes[0] + fileSizes[1];
              const total2 = fileSizes.slice(2).reduce((sum, size) => sum + size, firstTwo);

              // Group last two, then add to rest
              const lastTwo = fileSizes[fileSizes.length - 1] + fileSizes[fileSizes.length - 2];
              const total3 = fileSizes
                .slice(0, -2)
                .reduce((sum, size) => sum + size, lastTwo);

              // Property: All groupings should produce the same result
              expect(total1).toBe(total2);
              expect(total2).toBe(total3);

              // Verify with actual calculation
              const contents = fileSizes.map((size) => createMockContent(userId, size));
              contentStorage.set(userId, contents);
              const actualUsage = await storageService.calculateStorageUsage(userId);
              expect(actualUsage).toBe(total1);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );
  });
});
