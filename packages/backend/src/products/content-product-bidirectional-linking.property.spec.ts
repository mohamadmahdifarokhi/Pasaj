import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as fc from 'fast-check';
import { ProductsService } from './products.service';
import { Product, ProductDocument } from '../schemas/product.schema';
import { Content, ContentDocument } from '../schemas/content.schema';
import { ProductIndexingService } from './product-indexing.service';
import { LinkProductDto } from './dto/link-product.dto';

/**
 * Property-Based Tests for Content-Product Bidirectional Linking
 *
 * **Property 7: Content-Product Bidirectional Linking**
 * **Validates: Requirements 5.2**
 *
 * This test verifies that linking creates references in both directions:
 * 1. When a product is linked to content, the content's `products` array includes the product reference
 * 2. When a product is linked to content, the product's `linkedContent` array includes the content reference
 * 3. This bidirectional relationship is maintained consistently across all operations
 *
 * The property ensures that the system maintains data integrity and consistency
 * in the bidirectional relationship between products and content.
 */
describe('ProductsService - Content-Product Bidirectional Linking Property Tests', () => {
  let productsService: ProductsService;
  let productModel: Model<ProductDocument>;
  let contentModel: Model<ContentDocument>;

  // In-memory storage for testing
  let products: Map<string, any>;
  let contents: Map<string, any>;

  beforeEach(async () => {
    // Reset in-memory storage
    products = new Map();
    contents = new Map();

    // Mock Product Model
    const mockProductModel = {
      findById: jest.fn((id: string | Types.ObjectId) => {
        const idStr = id.toString();
        const product = products.get(idStr);
        return {
          exec: jest.fn(() => Promise.resolve(product || null)),
        };
      }),
      findByIdAndDelete: jest.fn((id: string | Types.ObjectId) => {
        const idStr = id.toString();
        products.delete(idStr);
        return {
          exec: jest.fn(() => Promise.resolve()),
        };
      }),
      updateMany: jest.fn(() => ({
        exec: jest.fn(() => Promise.resolve()),
      })),
    };

    // Mock Content Model
    const mockContentModel = {
      findById: jest.fn((id: string | Types.ObjectId) => {
        const idStr = id.toString();
        const content = contents.get(idStr);
        return {
          exec: jest.fn(() => Promise.resolve(content || null)),
        };
      }),
      find: jest.fn((query: any) => {
        const ids = query._id?.$in || [];
        const results = ids
          .map((id: Types.ObjectId) => contents.get(id.toString()))
          .filter((c: any) => c !== undefined);
        return {
          exec: jest.fn(() => Promise.resolve(results)),
        };
      }),
      updateMany: jest.fn(() => ({
        exec: jest.fn(() => Promise.resolve()),
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: getModelToken(Product.name),
          useValue: mockProductModel,
        },
        {
          provide: getModelToken(Content.name),
          useValue: mockContentModel,
        },
        {
          provide: ProductIndexingService,
          useValue: {
            indexProduct: jest.fn().mockResolvedValue(undefined),
            updateProductIndex: jest.fn().mockResolvedValue(undefined),
            removeProductFromIndex: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    productsService = module.get<ProductsService>(ProductsService);
    productModel = module.get<Model<ProductDocument>>(getModelToken(Product.name));
    contentModel = module.get<Model<ContentDocument>>(getModelToken(Content.name));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Helper function to create a mock product
   */
  const createMockProduct = (userId: string, productId?: string): any => {
    const id = productId || new Types.ObjectId().toString();
    const product = {
      _id: new Types.ObjectId(id),
      userId: new Types.ObjectId(userId),
      name: 'Test Product',
      description: 'Test Description',
      price: 100000,
      currency: 'IRR',
      category: 'test',
      status: 'active',
      linkedContent: [],
      images: [],
      tags: [],
      variants: [],
      externalLinks: [],
      inventory: { tracked: false, allowBackorder: false },
      analytics: { views: 0, clicks: 0, conversionRate: 0 },
      save: jest.fn(function() {
        products.set(this._id.toString(), this);
        return Promise.resolve(this);
      }),
      toString: () => id,
    };
    products.set(id, product);
    return product;
  };

  /**
   * Helper function to create mock content
   */
  const createMockContent = (userId: string, contentId?: string): any => {
    const id = contentId || new Types.ObjectId().toString();
    const content = {
      _id: new Types.ObjectId(id),
      userId: new Types.ObjectId(userId),
      type: 'video',
      title: 'Test Content',
      source: 'upload',
      status: 'ready',
      visibility: 'public',
      products: [],
      tags: [],
      media: {
        original: { url: 'test.mp4', cdnUrl: 'cdn.test.mp4', size: 1000 },
        thumbnail: 'thumb.jpg',
      },
      metadata: {
        resolution: { width: 1920, height: 1080 },
        size: 1000,
        format: 'mp4',
      },
      analytics: { views: 0, uniqueViews: 0 },
      save: jest.fn(function() {
        contents.set(this._id.toString(), this);
        return Promise.resolve(this);
      }),
      toString: () => id,
    };
    contents.set(id, content);
    return content;
  };

  describe('Property 7: Content-Product Bidirectional Linking', () => {
    /**
     * Custom arbitraries for generating test data
     */

    // Generate valid MongoDB ObjectId strings
    const objectIdArbitrary = fc
      .string({ minLength: 24, maxLength: 24 })
      .map((s) =>
        s.split('')
          .map((c) => c.charCodeAt(0).toString(16).padStart(2, '0'))
          .join('')
          .slice(0, 24)
      );

    // Generate timestamp for video products (0 to 3600 seconds)
    const timestampArbitrary = fc.integer({ min: 0, max: 3600 });

    // Generate position for image products (0.0 to 1.0 normalized coordinates)
    const positionArbitrary = fc.record({
      x: fc.double({ min: 0, max: 1 }),
      y: fc.double({ min: 0, max: 1 }),
    });

    // Generate link data (with optional timestamp and position)
    const linkDataArbitrary = fc.record({
      timestamp: fc.option(timestampArbitrary, { nil: undefined }),
      position: fc.option(positionArbitrary, { nil: undefined }),
    });

    /**
     * Main property test: Linking creates bidirectional references
     */
    it(
      'should create bidirectional references when linking product to content',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            objectIdArbitrary,
            linkDataArbitrary,
            async (userId, productId, contentId, linkData) => {
              // Create mock product and content
              const product = createMockProduct(userId, productId);
              const content = createMockContent(userId, contentId);

              // Create link DTO
              const linkDto: LinkProductDto = {
                contentId,
                timestamp: linkData.timestamp,
                position: linkData.position,
              };

              // Link product to content
              const result = await productsService.linkToContent(productId, userId, linkDto);

              // Property 1: Content should have product in its products array
              const updatedContent = contents.get(contentId);
              expect(updatedContent).toBeDefined();
              expect(updatedContent.products).toBeDefined();
              expect(updatedContent.products.length).toBe(1);

              const productLink = updatedContent.products[0];
              expect(productLink.productId.toString()).toBe(productId);

              // Verify timestamp and position if provided
              if (linkData.timestamp !== undefined) {
                expect(productLink.timestamp).toBe(linkData.timestamp);
              }
              if (linkData.position !== undefined) {
                expect(productLink.position).toEqual(linkData.position);
              }

              // Property 2: Product should have content in its linkedContent array
              const updatedProduct = products.get(productId);
              expect(updatedProduct).toBeDefined();
              expect(updatedProduct.linkedContent).toBeDefined();
              expect(updatedProduct.linkedContent.length).toBe(1);
              expect(updatedProduct.linkedContent[0].toString()).toBe(contentId);

              // Property 3: Both references should exist simultaneously
              expect(result.product.linkedContent.length).toBe(1);
              expect(result.content.products.length).toBe(1);
            },
          ),
          { numRuns: 100 }, // Run 100 iterations as specified
        );
      },
      60000, // 60 second timeout for property-based test
    );

    /**
     * Property test: Unlinking removes references from both sides
     */
    it(
      'should remove bidirectional references when unlinking product from content',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            objectIdArbitrary,
            linkDataArbitrary,
            async (userId, productId, contentId, linkData) => {
              // Create and link product to content
              const product = createMockProduct(userId, productId);
              const content = createMockContent(userId, contentId);

              const linkDto: LinkProductDto = {
                contentId,
                timestamp: linkData.timestamp,
                position: linkData.position,
              };

              await productsService.linkToContent(productId, userId, linkDto);

              // Verify link exists
              expect(contents.get(contentId).products.length).toBe(1);
              expect(products.get(productId).linkedContent.length).toBe(1);

              // Unlink product from content
              const result = await productsService.unlinkFromContent(productId, userId, contentId);

              // Property 1: Content should not have product in its products array
              const updatedContent = contents.get(contentId);
              expect(updatedContent.products.length).toBe(0);

              // Property 2: Product should not have content in its linkedContent array
              const updatedProduct = products.get(productId);
              expect(updatedProduct.linkedContent.length).toBe(0);

              // Property 3: Both references should be removed simultaneously
              expect(result.product.linkedContent.length).toBe(0);
              expect(result.content.products.length).toBe(0);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Multiple products can be linked to same content
     */
    it(
      'should maintain bidirectional references for multiple products on same content',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            fc.uniqueArray(objectIdArbitrary, { minLength: 2, maxLength: 5 }),
            async (userId, contentId, productIds) => {
              // Create content
              const content = createMockContent(userId, contentId);

              // Create and link multiple products
              productIds.forEach((productId) => createMockProduct(userId, productId));

              for (const productId of productIds) {
                const linkDto: LinkProductDto = { contentId };
                await productsService.linkToContent(productId, userId, linkDto);
              }

              // Property 1: Content should have all products in its products array
              const updatedContent = contents.get(contentId);
              expect(updatedContent.products.length).toBe(productIds.length);

              const linkedProductIds = updatedContent.products.map((p: any) => p.productId.toString());
              for (const productId of productIds) {
                expect(linkedProductIds).toContain(productId);
              }

              // Property 2: Each product should have content in its linkedContent array
              for (const productId of productIds) {
                const product = products.get(productId);
                expect(product.linkedContent.length).toBe(1);
                expect(product.linkedContent[0].toString()).toBe(contentId);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Same product can be linked to multiple content items
     */
    it(
      'should maintain bidirectional references when product is linked to multiple content items',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            fc.uniqueArray(objectIdArbitrary, { minLength: 2, maxLength: 5 }),
            async (userId, productId, contentIds) => {
              // Create product
              const product = createMockProduct(userId, productId);

              // Create and link multiple content items
              const contentItems = contentIds.map((contentId) => createMockContent(userId, contentId));

              for (const contentId of contentIds) {
                const linkDto: LinkProductDto = { contentId };
                await productsService.linkToContent(productId, userId, linkDto);
              }

              // Property 1: Product should have all content in its linkedContent array
              const updatedProduct = products.get(productId);
              expect(updatedProduct.linkedContent.length).toBe(contentIds.length);

              const linkedContentIds = updatedProduct.linkedContent.map((id: Types.ObjectId) => id.toString());
              for (const contentId of contentIds) {
                expect(linkedContentIds).toContain(contentId);
              }

              // Property 2: Each content should have product in its products array
              for (const contentId of contentIds) {
                const content = contents.get(contentId);
                expect(content.products.length).toBe(1);
                expect(content.products[0].productId.toString()).toBe(productId);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Linking is idempotent (linking twice should fail)
     */
    it(
      'should reject duplicate links between same product and content',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            objectIdArbitrary,
            async (userId, productId, contentId) => {
              // Create and link product to content
              createMockProduct(userId, productId);
              createMockContent(userId, contentId);

              const linkDto: LinkProductDto = { contentId };
              await productsService.linkToContent(productId, userId, linkDto);

              // Property: Attempting to link again should throw error
              await expect(
                productsService.linkToContent(productId, userId, linkDto)
              ).rejects.toThrow(/قبلاً به این محتوا متصل شده است/);

              // Verify only one link exists
              const content = contents.get(contentId);
              const product = products.get(productId);
              expect(content.products.length).toBe(1);
              expect(product.linkedContent.length).toBe(1);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Unlinking non-existent link is safe
     */
    it(
      'should handle unlinking when no link exists without breaking references',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            objectIdArbitrary,
            async (userId, productId, contentId) => {
              // Create product and content without linking
              createMockProduct(userId, productId);
              createMockContent(userId, contentId);

              // Unlink (should not throw error)
              const result = await productsService.unlinkFromContent(productId, userId, contentId);

              // Property: Both should have empty arrays
              expect(result.product.linkedContent.length).toBe(0);
              expect(result.content.products.length).toBe(0);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Link data (timestamp, position) is preserved
     */
    it(
      'should preserve timestamp and position data in bidirectional link',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            objectIdArbitrary,
            timestampArbitrary,
            positionArbitrary,
            async (userId, productId, contentId, timestamp, position) => {
              // Create and link with timestamp and position
              createMockProduct(userId, productId);
              createMockContent(userId, contentId);

              const linkDto: LinkProductDto = {
                contentId,
                timestamp,
                position,
              };

              await productsService.linkToContent(productId, userId, linkDto);

              // Property: Content should preserve timestamp and position
              const content = contents.get(contentId);
              const productLink = content.products[0];
              expect(productLink.timestamp).toBe(timestamp);
              expect(productLink.position).toEqual(position);

              // Property: Product reference exists (doesn't store timestamp/position)
              const product = products.get(productId);
              expect(product.linkedContent[0].toString()).toBe(contentId);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: getLinkedContent returns all linked content
     */
    it(
      'should return all content linked to a product',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            fc.uniqueArray(objectIdArbitrary, { minLength: 1, maxLength: 5 }),
            async (userId, productId, contentIds) => {
              // Create product and multiple content items
              createMockProduct(userId, productId);
              contentIds.forEach((contentId) => createMockContent(userId, contentId));

              // Link all content to product
              for (const contentId of contentIds) {
                const linkDto: LinkProductDto = { contentId };
                await productsService.linkToContent(productId, userId, linkDto);
              }

              // Get linked content
              const linkedContent = await productsService.getLinkedContent(productId, userId);

              // Property: Should return all linked content
              expect(linkedContent.length).toBe(contentIds.length);

              const returnedIds = linkedContent.map((c) => c._id.toString());
              for (const contentId of contentIds) {
                expect(returnedIds).toContain(contentId);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Consistency after multiple operations
     */
    it(
      'should maintain bidirectional consistency after multiple link/unlink operations',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            fc.uniqueArray(objectIdArbitrary, { minLength: 3, maxLength: 5 }),
            async (userId, productId, contentIds) => {
              // Create product and content items
              createMockProduct(userId, productId);
              contentIds.forEach((contentId) => createMockContent(userId, contentId));

              // Link all
              for (const contentId of contentIds) {
                const linkDto: LinkProductDto = { contentId };
                await productsService.linkToContent(productId, userId, linkDto);
              }

              // Unlink first half
              const unlinkCount = Math.floor(contentIds.length / 2);
              for (let i = 0; i < unlinkCount; i++) {
                await productsService.unlinkFromContent(productId, userId, contentIds[i]);
              }

              // Property: Product should have correct number of linked content
              const product = products.get(productId);
              expect(product.linkedContent.length).toBe(contentIds.length - unlinkCount);

              // Property: Each remaining content should have product link
              for (let i = unlinkCount; i < contentIds.length; i++) {
                const content = contents.get(contentIds[i]);
                expect(content.products.length).toBe(1);
                expect(content.products[0].productId.toString()).toBe(productId);
              }

              // Property: Unlinked content should not have product link
              for (let i = 0; i < unlinkCount; i++) {
                const content = contents.get(contentIds[i]);
                expect(content.products.length).toBe(0);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Bidirectional consistency is maintained across different users
     */
    it(
      'should maintain separate bidirectional links for different users',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            objectIdArbitrary,
            objectIdArbitrary,
            objectIdArbitrary,
            objectIdArbitrary,
            async (userId1, userId2, productId1, productId2, contentId1, contentId2) => {
              // Create products and content for two different users
              createMockProduct(userId1, productId1);
              createMockContent(userId1, contentId1);
              createMockProduct(userId2, productId2);
              createMockContent(userId2, contentId2);

              // Link for user 1
              const linkDto1: LinkProductDto = { contentId: contentId1 };
              await productsService.linkToContent(productId1, userId1, linkDto1);

              // Link for user 2
              const linkDto2: LinkProductDto = { contentId: contentId2 };
              await productsService.linkToContent(productId2, userId2, linkDto2);

              // Property: User 1's links should not affect user 2's links
              const product1 = products.get(productId1);
              const content1 = contents.get(contentId1);
              expect(product1.linkedContent.length).toBe(1);
              expect(product1.linkedContent[0].toString()).toBe(contentId1);
              expect(content1.products.length).toBe(1);
              expect(content1.products[0].productId.toString()).toBe(productId1);

              const product2 = products.get(productId2);
              const content2 = contents.get(contentId2);
              expect(product2.linkedContent.length).toBe(1);
              expect(product2.linkedContent[0].toString()).toBe(contentId2);
              expect(content2.products.length).toBe(1);
              expect(content2.products[0].productId.toString()).toBe(productId2);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );
  });
});
