import { Test, TestingModule } from '@nestjs/testing';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Types, Connection, Model } from 'mongoose';
import { ProductsService } from './products.service';
import { ProductIndexingService } from './product-indexing.service';
import { Product, ProductSchema, ProductDocument } from '../schemas/product.schema';
import { Content, ContentSchema, ContentDocument } from '../schemas/content.schema';
import { connectTestDatabase, disconnectTestDatabase, cleanTestDatabase } from '../test-utils/test-database';

describe('ProductsService - Product-Content Linking Integration', () => {
  let service: ProductsService;
  let moduleRef: TestingModule;
  let testConnection: Connection;
  let contentModel: Model<ContentDocument>;

  const mockUserId = new Types.ObjectId();

  beforeAll(async () => {
    const { uri, connection } = await connectTestDatabase();
    testConnection = connection;

    moduleRef = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(uri),
        MongooseModule.forFeature([
          { name: Product.name, schema: ProductSchema },
          { name: Content.name, schema: ContentSchema },
        ]),
      ],
      providers: [
        ProductsService,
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

    service = moduleRef.get<ProductsService>(ProductsService);
    contentModel = moduleRef.get<Model<ContentDocument>>(getModelToken(Content.name));
  });

  afterEach(async () => {
    // Clean database after each test
    if (testConnection) {
      await cleanTestDatabase(testConnection);
    }
  });

  afterAll(async () => {
    await moduleRef.close();
    await disconnectTestDatabase();
  });

  describe('Product-Content Linking Flow', () => {
    it('should create bidirectional links between product and content', async () => {
      // Create a product
      const product = await service.create(mockUserId.toString(), {
        name: 'Test Product',
        description: 'Test Description',
        price: 100000,
        currency: 'IRR',
        category: 'Electronics',
      });

      // Create a content document manually (since we don't have a content service yet)
      const content = await contentModel.create({
        userId: mockUserId,
        type: 'video',
        title: 'Test Video',
        source: 'upload',
        media: {
          original: {
            url: 'https://example.com/video.mp4',
            cdnUrl: 'https://cdn.example.com/video.mp4',
            size: 1000000,
          },
          thumbnail: 'https://cdn.example.com/thumb.jpg',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 1000000,
          format: 'mp4',
          duration: 60,
        },
        status: 'ready',
        visibility: 'public',
      });

      // Link product to content
      const result = await service.linkToContent(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          contentId: content._id.toString(),
          timestamp: 30,
        },
      );

      // Verify bidirectional links
      expect(result.product.linkedContent).toHaveLength(1);
      expect(result.product.linkedContent[0].toString()).toBe(content._id.toString());
      expect(result.content.products).toHaveLength(1);
      expect(result.content.products[0].productId.toString()).toBe((product as any)._id.toString());
      expect(result.content.products[0].timestamp).toBe(30);

      // Verify persistence by fetching again
      const fetchedProduct = await service.findOne(
        (product as any)._id.toString(),
        mockUserId.toString(),
      );
      expect(fetchedProduct.linkedContent).toHaveLength(1);

      const fetchedContent = await contentModel.findById(content._id);
      expect(fetchedContent.products).toHaveLength(1);
    });

    it('should enforce 20 product limit per content', async () => {
      // Create 20 products
      const products = await Promise.all(
        Array.from({ length: 20 }, (_, i) =>
          service.create(mockUserId.toString(), {
            name: `Product ${i}`,
            description: 'Test',
            price: 1000,
            currency: 'IRR',
            category: 'Test',
          }),
        ),
      );

      // Create content
      const content = await contentModel.create({
        userId: mockUserId,
        type: 'image',
        title: 'Test Image',
        source: 'upload',
        media: {
          original: {
            url: 'https://example.com/image.jpg',
            cdnUrl: 'https://cdn.example.com/image.jpg',
            size: 500000,
          },
          thumbnail: 'https://cdn.example.com/thumb.jpg',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 500000,
          format: 'jpg',
        },
        status: 'ready',
        visibility: 'public',
      });

      // Link all 20 products
      for (const product of products) {
        await service.linkToContent(
          (product as any)._id.toString(),
          mockUserId.toString(),
          {
            contentId: content._id.toString(),
            position: { x: 0.5, y: 0.5 },
          },
        );
      }

      // Try to link 21st product - should fail
      const extraProduct = await service.create(mockUserId.toString(), {
        name: 'Extra Product',
        description: 'Test',
        price: 1000,
        currency: 'IRR',
        category: 'Test',
      });

      await expect(
        service.linkToContent(
          (extraProduct as any)._id.toString(),
          mockUserId.toString(),
          {
            contentId: content._id.toString(),
          },
        ),
      ).rejects.toThrow('هر محتوا حداکثر می‌تواند ۲۰ محصول داشته باشد');
    });

    it('should remove product links from content when product is deleted', async () => {
      // Create product and content
      const product = await service.create(mockUserId.toString(), {
        name: 'Product to Delete',
        description: 'Test',
        price: 1000,
        currency: 'IRR',
        category: 'Test',
      });

      const content = await contentModel.create({
        userId: mockUserId,
        type: 'video',
        title: 'Test Video',
        source: 'upload',
        media: {
          original: {
            url: 'https://example.com/video.mp4',
            cdnUrl: 'https://cdn.example.com/video.mp4',
            size: 1000000,
          },
          thumbnail: 'https://cdn.example.com/thumb.jpg',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 1000000,
          format: 'mp4',
          duration: 60,
        },
        status: 'ready',
        visibility: 'public',
      });

      // Link product to content
      await service.linkToContent(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          contentId: content._id.toString(),
          timestamp: 15,
        },
      );

      // Verify link exists
      const linkedContent = await contentModel.findById(content._id);
      expect(linkedContent.products).toHaveLength(1);

      // Delete product
      await service.remove((product as any)._id.toString(), mockUserId.toString());

      // Verify link is removed from content
      const updatedContent = await contentModel.findById(content._id);
      expect(updatedContent.products).toHaveLength(0);
    });

    it('should unlink product from content', async () => {
      // Create product and content
      const product = await service.create(mockUserId.toString(), {
        name: 'Product to Unlink',
        description: 'Test',
        price: 1000,
        currency: 'IRR',
        category: 'Test',
      });

      const content = await contentModel.create({
        userId: mockUserId,
        type: 'video',
        title: 'Test Video',
        source: 'upload',
        media: {
          original: {
            url: 'https://example.com/video.mp4',
            cdnUrl: 'https://cdn.example.com/video.mp4',
            size: 1000000,
          },
          thumbnail: 'https://cdn.example.com/thumb.jpg',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 1000000,
          format: 'mp4',
          duration: 60,
        },
        status: 'ready',
        visibility: 'public',
      });

      // Link product to content
      await service.linkToContent(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          contentId: content._id.toString(),
          timestamp: 20,
        },
      );

      // Verify link exists
      let fetchedProduct = await service.findOne(
        (product as any)._id.toString(),
        mockUserId.toString(),
      );
      expect(fetchedProduct.linkedContent).toHaveLength(1);

      // Unlink
      await service.unlinkFromContent(
        (product as any)._id.toString(),
        mockUserId.toString(),
        content._id.toString(),
      );

      // Verify link is removed
      fetchedProduct = await service.findOne(
        (product as any)._id.toString(),
        mockUserId.toString(),
      );
      expect(fetchedProduct.linkedContent).toHaveLength(0);

      const updatedContent = await contentModel.findById(content._id);
      expect(updatedContent.products).toHaveLength(0);
    });

    it('should get all linked content for a product', async () => {
      // Create product
      const product = await service.create(mockUserId.toString(), {
        name: 'Product with Multiple Content',
        description: 'Test',
        price: 1000,
        currency: 'IRR',
        category: 'Test',
      });

      // Create multiple content items
      const content1 = await contentModel.create({
        userId: mockUserId,
        type: 'video',
        title: 'Video 1',
        source: 'upload',
        media: {
          original: {
            url: 'https://example.com/video1.mp4',
            cdnUrl: 'https://cdn.example.com/video1.mp4',
            size: 1000000,
          },
          thumbnail: 'https://cdn.example.com/thumb1.jpg',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 1000000,
          format: 'mp4',
          duration: 60,
        },
        status: 'ready',
        visibility: 'public',
      });

      const content2 = await contentModel.create({
        userId: mockUserId,
        type: 'image',
        title: 'Image 1',
        source: 'upload',
        media: {
          original: {
            url: 'https://example.com/image1.jpg',
            cdnUrl: 'https://cdn.example.com/image1.jpg',
            size: 500000,
          },
          thumbnail: 'https://cdn.example.com/thumb2.jpg',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 500000,
          format: 'jpg',
        },
        status: 'ready',
        visibility: 'public',
      });

      // Link product to both content items
      await service.linkToContent(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          contentId: content1._id.toString(),
          timestamp: 10,
        },
      );

      await service.linkToContent(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          contentId: content2._id.toString(),
          position: { x: 0.3, y: 0.7 },
        },
      );

      // Get linked content
      const linkedContent = await service.getLinkedContent(
        (product as any)._id.toString(),
        mockUserId.toString(),
      );

      expect(linkedContent).toHaveLength(2);
      const contentIds = linkedContent.map((c) => (c as any)._id.toString());
      expect(contentIds).toContain(content1._id.toString());
      expect(contentIds).toContain(content2._id.toString());
    });
  });
});
