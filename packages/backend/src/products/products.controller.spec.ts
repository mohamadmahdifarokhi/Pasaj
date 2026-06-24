import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { ProductsModule } from './products.module';
import { ProductIndexingService } from './product-indexing.service';
import { AuthModule } from '../auth/auth.module';
import { Product, ProductSchema } from '../schemas/product.schema';
import { User, UserSchema } from '../schemas/user.schema';
import { connectTestDatabase, disconnectTestDatabase } from '../test-utils/test-database';
import { Types } from 'mongoose';

describe('ProductsController (Integration)', () => {
  let app: INestApplication;
  let mongoConnection: any;
  let mongoUri: string;
  let accessToken: string;
  let userId: string;
  let csrfToken: string;

  beforeAll(async () => {
    // Connect to test database
    const dbConnection = await connectTestDatabase();
    mongoConnection = dbConnection.connection;
    mongoUri = dbConnection.uri;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: '.env',
        }),
        MongooseModule.forRoot(mongoUri),
        MongooseModule.forFeature([
          { name: Product.name, schema: ProductSchema },
          { name: User.name, schema: UserSchema },
        ]),
        AuthModule,
        ProductsModule,
      ],
    })
      .overrideProvider(ProductIndexingService)
      .useValue({
        indexProduct: jest.fn().mockResolvedValue(undefined),
        updateProductIndex: jest.fn().mockResolvedValue(undefined),
        removeProductFromIndex: jest.fn().mockResolvedValue(undefined),
        scheduleIndex: jest.fn().mockResolvedValue(undefined),
        scheduleDelete: jest.fn().mockResolvedValue(undefined),
        bulkIndexProducts: jest.fn().mockResolvedValue(undefined),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.init();

    // Create a test user and get auth token
    const registerResponse = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'test@example.com',
        password: 'Test1234!',
        phone: '09123456789',
        username: 'testuser',
        instagramUsername: 'testuser_ig',
      });

    userId = registerResponse.body.id;

    // Login to get tokens
    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'test@example.com',
        password: 'Test1234!',
      });

    // Extract tokens from cookies
    const cookies = loginResponse.headers['set-cookie'];
    const accessTokenCookie = cookies.find((cookie: string) =>
      cookie.startsWith('access_token='),
    );
    accessToken = accessTokenCookie.split(';')[0].split('=')[1];
    csrfToken = loginResponse.body.csrfToken;
  });

  afterAll(async () => {
    await disconnectTestDatabase();
    await app.close();
  });

  describe('POST /products', () => {
    it('should create a new product', async () => {
      const createProductDto = {
        name: 'Test Product',
        description: 'Test Description',
        price: 100,
        category: 'Test Category',
        currency: 'IRR',
        status: 'draft',
      };

      const response = await request(app.getHttpServer())
        .post('/products')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send(createProductDto)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe(createProductDto.name);
      expect(response.body.description).toBe(createProductDto.description);
      expect(response.body.price).toBe(createProductDto.price);
      expect(response.body.category).toBe(createProductDto.category);
      expect(response.body.currency).toBe(createProductDto.currency);
      expect(response.body.status).toBe(createProductDto.status);
    });

    it('should create a product with Persian text', async () => {
      const createProductDto = {
        name: 'محصول تست',
        description: 'توضیحات تست',
        price: 100000,
        category: 'دسته‌بندی تست',
        tags: ['برچسب۱', 'برچسب۲'],
      };

      const response = await request(app.getHttpServer())
        .post('/products')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send(createProductDto)
        .expect(201);

      expect(response.body.name).toBe(createProductDto.name);
      expect(response.body.description).toBe(createProductDto.description);
      expect(response.body.category).toBe(createProductDto.category);
      expect(response.body.tags).toEqual(createProductDto.tags);
    });

    it('should reject product with invalid data', async () => {
      const createProductDto = {
        name: '', // Invalid: empty name
        description: 'Test Description',
        price: -10, // Invalid: negative price
        category: 'Test Category',
      };

      await request(app.getHttpServer())
        .post('/products')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send(createProductDto)
        .expect(400);
    });

    it('should reject unauthenticated requests', async () => {
      const createProductDto = {
        name: 'Test Product',
        description: 'Test Description',
        price: 100,
        category: 'Test Category',
      };

      await request(app.getHttpServer())
        .post('/products')
        .send(createProductDto)
        .expect(401);
    });
  });

  describe('GET /products', () => {
    let productId: string;

    beforeAll(async () => {
      // Create a test product
      const response = await request(app.getHttpServer())
        .post('/products')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({
          name: 'Test Product for List',
          description: 'Test Description',
          price: 100,
          category: 'Test Category',
        });

      productId = response.body.id;
    });

    it('should return paginated products', async () => {
      const response = await request(app.getHttpServer())
        .get('/products')
        .set('Cookie', [`access_token=${accessToken}`])
        .expect(200);

      expect(response.body).toHaveProperty('products');
      expect(response.body).toHaveProperty('pagination');
      expect(Array.isArray(response.body.products)).toBe(true);
      expect(response.body.products.length).toBeGreaterThan(0);
      expect(response.body.pagination).toHaveProperty('total');
      expect(response.body.pagination).toHaveProperty('page');
      expect(response.body.pagination).toHaveProperty('totalPages');
    });

    it('should support pagination parameters', async () => {
      const response = await request(app.getHttpServer())
        .get('/products?page=1&limit=10')
        .set('Cookie', [`access_token=${accessToken}`])
        .expect(200);

      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.limit).toBe(10);
    });

    it('should filter by status', async () => {
      const response = await request(app.getHttpServer())
        .get('/products?status=draft')
        .set('Cookie', [`access_token=${accessToken}`])
        .expect(200);

      expect(response.body.products.every((p: any) => p.status === 'draft')).toBe(
        true,
      );
    });

    it('should reject unauthenticated requests', async () => {
      await request(app.getHttpServer()).get('/products').expect(401);
    });
  });

  describe('GET /products/:id', () => {
    let productId: string;

    beforeAll(async () => {
      // Create a test product
      const response = await request(app.getHttpServer())
        .post('/products')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({
          name: 'Test Product for Get',
          description: 'Test Description',
          price: 100,
          category: 'Test Category',
        });

      productId = response.body.id;
    });

    it('should return a product by id', async () => {
      const response = await request(app.getHttpServer())
        .get(`/products/${productId}`)
        .set('Cookie', [`access_token=${accessToken}`])
        .expect(200);

      expect(response.body.id).toBe(productId);
      expect(response.body).toHaveProperty('name');
      expect(response.body).toHaveProperty('description');
      expect(response.body).toHaveProperty('price');
    });

    it('should return 404 for non-existent product', async () => {
      const fakeId = new Types.ObjectId().toString();

      await request(app.getHttpServer())
        .get(`/products/${fakeId}`)
        .set('Cookie', [`access_token=${accessToken}`])
        .expect(404);
    });

    it('should return 400 for invalid product id', async () => {
      await request(app.getHttpServer())
        .get('/products/invalid-id')
        .set('Cookie', [`access_token=${accessToken}`])
        .expect(400);
    });

    it('should reject unauthenticated requests', async () => {
      await request(app.getHttpServer()).get(`/products/${productId}`).expect(401);
    });
  });

  describe('PUT /products/:id', () => {
    let productId: string;

    beforeEach(async () => {
      // Create a test product
      const response = await request(app.getHttpServer())
        .post('/products')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({
          name: 'Test Product for Update',
          description: 'Test Description',
          price: 100,
          category: 'Test Category',
        });

      productId = response.body.id;
    });

    it('should update a product', async () => {
      const updateProductDto = {
        name: 'Updated Product',
        price: 200,
      };

      const response = await request(app.getHttpServer())
        .put(`/products/${productId}`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send(updateProductDto)
        .expect(200);

      expect(response.body.name).toBe(updateProductDto.name);
      expect(response.body.price).toBe(updateProductDto.price);
    });

    it('should update product with Persian text', async () => {
      const updateProductDto = {
        name: 'محصول به‌روزرسانی شده',
        description: 'توضیحات جدید',
      };

      const response = await request(app.getHttpServer())
        .put(`/products/${productId}`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send(updateProductDto)
        .expect(200);

      expect(response.body.name).toBe(updateProductDto.name);
      expect(response.body.description).toBe(updateProductDto.description);
    });

    it('should return 404 for non-existent product', async () => {
      const fakeId = new Types.ObjectId().toString();

      await request(app.getHttpServer())
        .put(`/products/${fakeId}`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({ name: 'Updated' })
        .expect(404);
    });

    it('should reject unauthenticated requests', async () => {
      await request(app.getHttpServer())
        .put(`/products/${productId}`)
        .send({ name: 'Updated' })
        .expect(401);
    });
  });

  describe('DELETE /products/:id', () => {
    let productId: string;

    beforeEach(async () => {
      // Create a test product
      const response = await request(app.getHttpServer())
        .post('/products')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({
          name: 'Test Product for Delete',
          description: 'Test Description',
          price: 100,
          category: 'Test Category',
        });

      productId = response.body.id;
    });

    it('should delete a product', async () => {
      await request(app.getHttpServer())
        .delete(`/products/${productId}`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .expect(204);

      // Verify product is deleted
      await request(app.getHttpServer())
        .get(`/products/${productId}`)
        .set('Cookie', [`access_token=${accessToken}`])
        .expect(404);
    });

    it('should return 404 for non-existent product', async () => {
      const fakeId = new Types.ObjectId().toString();

      await request(app.getHttpServer())
        .delete(`/products/${fakeId}`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .expect(404);
    });

    it('should reject unauthenticated requests', async () => {
      await request(app.getHttpServer())
        .delete(`/products/${productId}`)
        .expect(401);
    });
  });

  describe('POST /products/:id/images', () => {
    let productId: string;

    beforeEach(async () => {
      // Create a test product
      const response = await request(app.getHttpServer())
        .post('/products')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({
          name: 'Test Product for Images',
          description: 'Test Description',
          price: 100,
          category: 'Test Category',
        });

      productId = response.body.id;
    });

    it('should upload a product image', async () => {
      // Create a test image buffer (1x1 red pixel PNG)
      const testImageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
        'base64',
      );

      const response = await request(app.getHttpServer())
        .post(`/products/${productId}/images`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .attach('image', testImageBuffer, 'test-image.png')
        .expect(201);

      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('image');
      expect(response.body.image).toHaveProperty('url');
      expect(response.body.image).toHaveProperty('thumbnailUrl');
      expect(response.body.image).toHaveProperty('width');
      expect(response.body.image).toHaveProperty('height');
      expect(response.body).toHaveProperty('product');
      expect(response.body.product.images).toContain(response.body.image.url);
    });

    it('should reject request without image file', async () => {
      await request(app.getHttpServer())
        .post(`/products/${productId}/images`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .expect(400);
    });

    it('should reject upload for non-existent product', async () => {
      const fakeId = new Types.ObjectId().toString();
      const testImageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
        'base64',
      );

      await request(app.getHttpServer())
        .post(`/products/${fakeId}/images`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .attach('image', testImageBuffer, 'test-image.png')
        .expect(404);
    });

    it('should reject unauthenticated requests', async () => {
      const testImageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
        'base64',
      );

      await request(app.getHttpServer())
        .post(`/products/${productId}/images`)
        .attach('image', testImageBuffer, 'test-image.png')
        .expect(401);
    });
  });

  describe('DELETE /products/:id/images', () => {
    let productId: string;
    let imageUrl: string;

    beforeEach(async () => {
      // Create a test product
      const productResponse = await request(app.getHttpServer())
        .post('/products')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({
          name: 'Test Product for Image Delete',
          description: 'Test Description',
          price: 100,
          category: 'Test Category',
        });

      productId = productResponse.body.id;

      // Upload an image
      const testImageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
        'base64',
      );

      const imageResponse = await request(app.getHttpServer())
        .post(`/products/${productId}/images`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .attach('image', testImageBuffer, 'test-image.png');

      imageUrl = imageResponse.body.image.url;
    });

    it('should delete a product image', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/products/${productId}/images`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({ imageUrl })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.product.images).not.toContain(imageUrl);
    });

    it('should reject request without imageUrl', async () => {
      await request(app.getHttpServer())
        .delete(`/products/${productId}/images`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({})
        .expect(400);
    });

    it('should reject delete for non-existent product', async () => {
      const fakeId = new Types.ObjectId().toString();

      await request(app.getHttpServer())
        .delete(`/products/${fakeId}/images`)
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({ imageUrl })
        .expect(404);
    });

    it('should reject unauthenticated requests', async () => {
      await request(app.getHttpServer())
        .delete(`/products/${productId}/images`)
        .send({ imageUrl })
        .expect(401);
    });
  });
});
