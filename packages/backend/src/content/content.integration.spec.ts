import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { MongooseModule } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { ContentModule } from './content.module';
import { Content, ContentSchema } from '../schemas/content.schema';
import { User, UserSchema } from '../schemas/user.schema';
import { Product, ProductSchema } from '../schemas/product.schema';
import { connectTestDatabase, disconnectTestDatabase } from '../test-utils/test-database';

describe('Content API Integration Tests', () => {
  let app: INestApplication;
  let mongoConnection: any;
  let userId: Types.ObjectId;
  let username: string;

  beforeAll(async () => {
    const testDb = await connectTestDatabase();
    mongoConnection = testDb.connection;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(testDb.uri),
        MongooseModule.forFeature([
          { name: Content.name, schema: ContentSchema },
          { name: User.name, schema: UserSchema },
          { name: Product.name, schema: ProductSchema },
        ]),
        ContentModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    // Create test user
    userId = new Types.ObjectId();
    username = 'testuser';

    const userModel = mongoConnection.model(User.name, UserSchema);
    await userModel.create({
      _id: userId,
      email: 'test@example.com',
      username,
      phone: '+989123456789',
      passwordHash: 'hashedpassword',
      profile: {
        displayName: 'Test User',
      },
      subscription: {
        plan: 'free',
        status: 'active',
      },
    });
  });

  afterAll(async () => {
    await disconnectTestDatabase();
    await app.close();
  });

  beforeEach(async () => {
    // Clear content collection before each test
    const contentModel = mongoConnection.model(Content.name, ContentSchema);
    await contentModel.deleteMany({});
  });

  describe('GET /content/user/:username', () => {
    it('should return empty array when user has no content', async () => {
      const response = await request(app.getHttpServer())
        .get(`/content/user/${username}`)
        .expect(200);

      expect(response.body).toEqual({
        items: [],
        total: 0,
        page: 1,
        limit: 20,
        hasMore: false,
      });
    });

    it('should return content in reverse chronological order (Requirement 6.2)', async () => {
      const contentModel = mongoConnection.model(Content.name, ContentSchema);

      // Create content with different timestamps
      const content1 = await contentModel.create({
        userId,
        type: 'video',
        title: 'First Content',
        source: 'upload',
        media: {
          original: { url: 'url1', cdnUrl: 'cdn1', size: 1000 },
          thumbnail: 'thumb1',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 1000,
          format: 'mp4',
        },
        status: 'ready',
        visibility: 'public',
        createdAt: new Date('2024-01-01'),
      });

      const content2 = await contentModel.create({
        userId,
        type: 'image',
        title: 'Second Content',
        source: 'upload',
        media: {
          original: { url: 'url2', cdnUrl: 'cdn2', size: 2000 },
          thumbnail: 'thumb2',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 2000,
          format: 'jpg',
        },
        status: 'ready',
        visibility: 'public',
        createdAt: new Date('2024-01-02'),
      });

      const content3 = await contentModel.create({
        userId,
        type: 'video',
        title: 'Third Content',
        source: 'upload',
        media: {
          original: { url: 'url3', cdnUrl: 'cdn3', size: 3000 },
          thumbnail: 'thumb3',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 3000,
          format: 'mp4',
        },
        status: 'ready',
        visibility: 'public',
        createdAt: new Date('2024-01-03'),
      });

      const response = await request(app.getHttpServer())
        .get(`/content/user/${username}`)
        .expect(200);

      expect(response.body.items).toHaveLength(3);
      // Should be in reverse chronological order (newest first)
      expect(response.body.items[0].title).toBe('Third Content');
      expect(response.body.items[1].title).toBe('Second Content');
      expect(response.body.items[2].title).toBe('First Content');
    });

    it('should implement pagination with 20 items per page (Requirement 6.6)', async () => {
      const contentModel = mongoConnection.model(Content.name, ContentSchema);

      // Create 25 content items
      const contentItems = [];
      for (let i = 1; i <= 25; i++) {
        contentItems.push({
          userId,
          type: 'video',
          title: `Content ${i}`,
          source: 'upload',
          media: {
            original: { url: `url${i}`, cdnUrl: `cdn${i}`, size: 1000 },
            thumbnail: `thumb${i}`,
          },
          metadata: {
            resolution: { width: 1920, height: 1080 },
            size: 1000,
            format: 'mp4',
          },
          status: 'ready',
          visibility: 'public',
          createdAt: new Date(2024, 0, i),
        });
      }
      await contentModel.insertMany(contentItems);

      // First page
      const page1Response = await request(app.getHttpServer())
        .get(`/content/user/${username}`)
        .query({ page: 1, limit: 20 })
        .expect(200);

      expect(page1Response.body.items).toHaveLength(20);
      expect(page1Response.body.total).toBe(25);
      expect(page1Response.body.page).toBe(1);
      expect(page1Response.body.limit).toBe(20);
      expect(page1Response.body.hasMore).toBe(true);

      // Second page
      const page2Response = await request(app.getHttpServer())
        .get(`/content/user/${username}`)
        .query({ page: 2, limit: 20 })
        .expect(200);

      expect(page2Response.body.items).toHaveLength(5);
      expect(page2Response.body.total).toBe(25);
      expect(page2Response.body.page).toBe(2);
      expect(page2Response.body.hasMore).toBe(false);
    });

    it('should support custom page size', async () => {
      const contentModel = mongoConnection.model(Content.name, ContentSchema);

      // Create 15 content items
      const contentItems = [];
      for (let i = 1; i <= 15; i++) {
        contentItems.push({
          userId,
          type: 'video',
          title: `Content ${i}`,
          source: 'upload',
          media: {
            original: { url: `url${i}`, cdnUrl: `cdn${i}`, size: 1000 },
            thumbnail: `thumb${i}`,
          },
          metadata: {
            resolution: { width: 1920, height: 1080 },
            size: 1000,
            format: 'mp4',
          },
          status: 'ready',
          visibility: 'public',
        });
      }
      await contentModel.insertMany(contentItems);

      const response = await request(app.getHttpServer())
        .get(`/content/user/${username}`)
        .query({ page: 1, limit: 10 })
        .expect(200);

      expect(response.body.items).toHaveLength(10);
      expect(response.body.limit).toBe(10);
      expect(response.body.hasMore).toBe(true);
    });

    it('should only return ready and public content by default', async () => {
      const contentModel = mongoConnection.model(Content.name, ContentSchema);

      await contentModel.create([
        {
          userId,
          type: 'video',
          title: 'Ready Public',
          source: 'upload',
          media: {
            original: { url: 'url1', cdnUrl: 'cdn1', size: 1000 },
            thumbnail: 'thumb1',
          },
          metadata: {
            resolution: { width: 1920, height: 1080 },
            size: 1000,
            format: 'mp4',
          },
          status: 'ready',
          visibility: 'public',
        },
        {
          userId,
          type: 'video',
          title: 'Processing Public',
          source: 'upload',
          media: {
            original: { url: 'url2', cdnUrl: 'cdn2', size: 1000 },
            thumbnail: 'thumb2',
          },
          metadata: {
            resolution: { width: 1920, height: 1080 },
            size: 1000,
            format: 'mp4',
          },
          status: 'processing',
          visibility: 'public',
        },
        {
          userId,
          type: 'video',
          title: 'Ready Private',
          source: 'upload',
          media: {
            original: { url: 'url3', cdnUrl: 'cdn3', size: 1000 },
            thumbnail: 'thumb3',
          },
          metadata: {
            resolution: { width: 1920, height: 1080 },
            size: 1000,
            format: 'mp4',
          },
          status: 'ready',
          visibility: 'private',
        },
      ]);

      const response = await request(app.getHttpServer())
        .get(`/content/user/${username}`)
        .expect(200);

      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].title).toBe('Ready Public');
    });

    it('should populate product details', async () => {
      const contentModel = mongoConnection.model(Content.name, ContentSchema);
      const productModel = mongoConnection.model(Product.name, ProductSchema);

      // Create a product
      const product = await productModel.create({
        userId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        images: ['product-image.jpg'],
        category: 'test-category',
        status: 'active',
      });

      // Create content with product link
      await contentModel.create({
        userId,
        type: 'video',
        title: 'Content with Product',
        source: 'upload',
        media: {
          original: { url: 'url1', cdnUrl: 'cdn1', size: 1000 },
          thumbnail: 'thumb1',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 1000,
          format: 'mp4',
        },
        products: [
          {
            productId: product._id,
            timestamp: 10,
          },
        ],
        status: 'ready',
        visibility: 'public',
      });

      const response = await request(app.getHttpServer())
        .get(`/content/user/${username}`)
        .expect(200);

      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].products).toHaveLength(1);
      expect(response.body.items[0].products[0].productId.name).toBe('Test Product');
      expect(response.body.items[0].products[0].productId.price).toBe(100000);
    });

    it('should return 404 for non-existent user', async () => {
      await request(app.getHttpServer()).get('/content/user/nonexistent').expect(404);
    });
  });

  describe('GET /content/:id', () => {
    it('should return content by ID', async () => {
      const contentModel = mongoConnection.model(Content.name, ContentSchema);

      const content = await contentModel.create({
        userId,
        type: 'video',
        title: 'Test Content',
        source: 'upload',
        media: {
          original: { url: 'url1', cdnUrl: 'cdn1', size: 1000 },
          thumbnail: 'thumb1',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 1000,
          format: 'mp4',
        },
        status: 'ready',
        visibility: 'public',
      });

      const response = await request(app.getHttpServer())
        .get(`/content/${content._id}`)
        .expect(200);

      expect(response.body.title).toBe('Test Content');
      expect(response.body._id).toBe(content._id.toString());
    });

    it('should return 404 for non-existent content', async () => {
      const fakeId = new Types.ObjectId();
      await request(app.getHttpServer()).get(`/content/${fakeId}`).expect(404);
    });

    it('should return 400 for invalid content ID', async () => {
      await request(app.getHttpServer()).get('/content/invalid-id').expect(400);
    });
  });
});
