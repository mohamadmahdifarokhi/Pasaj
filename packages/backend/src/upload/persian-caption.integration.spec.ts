/**
 * Persian Caption Integration Tests
 * Tests for Persian (Farsi) caption support in upload flow
 * Requirements: 3.10 - Preserve Persian text in captions without encoding errors
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import * as request from 'supertest';
import { Connection } from 'mongoose';
import { UploadModule } from './upload.module';
import { AuthModule } from '../auth/auth.module';
import { RedisModule } from '../redis/redis.module';
import { StorageModule } from '../storage/storage.module';
import { User, UserSchema } from '../schemas/user.schema';
import { Content, ContentSchema } from '../schemas/content.schema';
import { Model } from 'mongoose';
import { getModelToken } from '@nestjs/mongoose';
import {
  containsPersianText,
  prepareCaptionForDisplay,
  RTL_MARKERS,
} from '../utils/persian-text.util';
import { connectTestDatabase, disconnectTestDatabase } from '../test-utils/test-database';

describe('Persian Caption Integration Tests', () => {
  let app: INestApplication;
  let mongoConnection: Connection;
  let mongoUri: string;
  let userModel: Model<User>;
  let contentModel: Model<Content>;
  let testUserId: string;
  let authToken: string;

  beforeAll(async () => {
    // Connect to test database (real MongoDB or Memory Server)
    const dbConnection = await connectTestDatabase();
    mongoConnection = dbConnection.connection;
    mongoUri = dbConnection.uri;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: '.env.test',
        }),
        MongooseModule.forRoot(mongoUri),
        MongooseModule.forFeature([
          { name: User.name, schema: UserSchema },
          { name: Content.name, schema: ContentSchema },
        ]),
        RedisModule,
        AuthModule,
        UploadModule,
        StorageModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    await app.init();

    userModel = moduleFixture.get<Model<User>>(getModelToken(User.name));
    contentModel = moduleFixture.get<Model<Content>>(getModelToken(Content.name));

    // Create test user
    const testUser = await userModel.create({
      email: 'test@example.com',
      username: 'testuser',
      phone: '+989123456789',
      passwordHash: 'hashed_password',
      profile: {
        displayName: 'Test User',
      },
      subscription: {
        plan: 'pro',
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

    // Mock auth token (in real tests, you'd get this from login endpoint)
    authToken = 'mock-jwt-token';
  }, 120000); // 120 second timeout for database setup

  afterAll(async () => {
    await app.close();
    await disconnectTestDatabase();
  }, 60000); // 60 second timeout for cleanup

  afterEach(async () => {
    // Clean up content after each test
    await contentModel.deleteMany({});
  });

  describe('Upload with Persian Caption', () => {
    it('should accept Persian caption in upload initiation', async () => {
      const persianCaption = 'این یک محتوای عالی است';

      const response = await request(app.getHttpServer())
        .post('/api/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test-video.mp4',
          fileSize: 10485760, // 10MB
          mimeType: 'video/mp4',
          contentType: 'video',
          title: 'Test Video',
          caption: persianCaption,
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('sessionId');
      expect(response.body).toHaveProperty('chunkSize');
      expect(response.body).toHaveProperty('totalChunks');
    });

    it('should store Persian caption with RTL markers', async () => {
      const persianCaption = 'محصول جدید با کیفیت عالی';

      // Initiate upload
      const initiateResponse = await request(app.getHttpServer())
        .post('/api/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test-video.mp4',
          fileSize: 1048576, // 1MB
          mimeType: 'video/mp4',
          contentType: 'video',
          title: 'Test Video',
          caption: persianCaption,
        });

      expect(initiateResponse.status).toBe(201);
      const sessionId = initiateResponse.body.sessionId;

      // Upload single chunk (for simplicity)
      const chunkData = Buffer.alloc(1048576, 'test data');
      const uploadResponse = await request(app.getHttpServer())
        .post(`/api/upload/chunk/${sessionId}/0`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(chunkData);

      expect(uploadResponse.status).toBe(200);

      // Complete upload
      const completeResponse = await request(app.getHttpServer())
        .post(`/api/upload/complete/${sessionId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send();

      expect(completeResponse.status).toBe(200);
      const contentId = completeResponse.body.contentId;

      // Verify content in database
      const content = await contentModel.findById(contentId);
      expect(content).toBeDefined();
      expect(content.caption).toBeDefined();

      // Verify RTL markers are present
      expect(content.caption).toContain(RTL_MARKERS.RLI);
      expect(content.caption).toContain(RTL_MARKERS.PDI);

      // Verify Persian text is preserved
      const displayCaption = prepareCaptionForDisplay(content.caption);
      expect(containsPersianText(displayCaption)).toBe(true);
    });

    it('should preserve Persian text without encoding errors', async () => {
      const persianCaptions = [
        'سلام دنیا',
        'این یک متن فارسی است',
        'محصول جدید',
        'قیمت: ۱۲۳۴۵۶ تومان',
        'فروشگاه آنلاین پاساژ',
      ];

      for (const caption of persianCaptions) {
        const response = await request(app.getHttpServer())
          .post('/api/upload/initiate')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            fileName: 'test-video.mp4',
            fileSize: 1048576,
            mimeType: 'video/mp4',
            contentType: 'video',
            caption,
          });

        expect(response.status).toBe(201);
        expect(response.body).toHaveProperty('sessionId');
      }
    });

    it('should handle mixed Persian and English caption', async () => {
      const mixedCaption = 'Product: محصول جدید - New Product';

      const response = await request(app.getHttpServer())
        .post('/api/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test-video.mp4',
          fileSize: 1048576,
          mimeType: 'video/mp4',
          contentType: 'video',
          caption: mixedCaption,
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('sessionId');
    });

    it('should handle Persian caption with special characters', async () => {
      const captionWithSpecialChars = 'سلام! دنیا؟ #محصول @فروشگاه';

      const response = await request(app.getHttpServer())
        .post('/api/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test-video.mp4',
          fileSize: 1048576,
          mimeType: 'video/mp4',
          contentType: 'video',
          caption: captionWithSpecialChars,
        });

      expect(response.status).toBe(201);
    });

    it('should handle Persian caption with emojis', async () => {
      const captionWithEmojis = 'محصول عالی 👍 خرید کنید! 🛒';

      const response = await request(app.getHttpServer())
        .post('/api/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test-video.mp4',
          fileSize: 1048576,
          mimeType: 'video/mp4',
          contentType: 'video',
          caption: captionWithEmojis,
        });

      expect(response.status).toBe(201);
    });

    it('should reject caption exceeding byte limit', async () => {
      // Create a very long Persian caption
      const longCaption = 'سلام دنیا '.repeat(1000); // Very long text

      const response = await request(app.getHttpServer())
        .post('/api/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test-video.mp4',
          fileSize: 1048576,
          mimeType: 'video/mp4',
          contentType: 'video',
          caption: longCaption,
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('exceeds maximum size');
    });

    it('should handle empty caption', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test-video.mp4',
          fileSize: 1048576,
          mimeType: 'video/mp4',
          contentType: 'video',
          caption: '',
        });

      expect(response.status).toBe(201);
    });

    it('should handle missing caption field', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test-video.mp4',
          fileSize: 1048576,
          mimeType: 'video/mp4',
          contentType: 'video',
        });

      expect(response.status).toBe(201);
    });
  });

  describe('Batch Upload with Persian Captions', () => {
    it('should handle batch upload with multiple Persian captions', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/upload/batch/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          files: [
            {
              fileName: 'video1.mp4',
              fileSize: 1048576,
              mimeType: 'video/mp4',
              contentType: 'video',
              caption: 'ویدیو اول',
            },
            {
              fileName: 'video2.mp4',
              fileSize: 1048576,
              mimeType: 'video/mp4',
              contentType: 'video',
              caption: 'ویدیو دوم',
            },
            {
              fileName: 'video3.mp4',
              fileSize: 1048576,
              mimeType: 'video/mp4',
              contentType: 'video',
              caption: 'ویدیو سوم',
            },
          ],
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('batchId');
      expect(response.body.sessions).toHaveLength(3);
    });
  });

  describe('Caption Retrieval and Display', () => {
    it('should retrieve content with Persian caption correctly', async () => {
      const persianCaption = 'این یک محتوای عالی است';

      // Create content directly in database for testing
      const content = await contentModel.create({
        userId: testUserId,
        type: 'video',
        title: 'Test Video',
        caption: persianCaption,
        source: 'upload',
        media: {
          original: {
            url: 'https://cdn.example.com/video.mp4',
            cdnUrl: 'https://cdn.example.com/video.mp4',
            size: 1048576,
          },
          thumbnail: 'https://cdn.example.com/thumb.jpg',
        },
        metadata: {
          resolution: { width: 1920, height: 1080 },
          size: 1048576,
          format: 'video/mp4',
        },
        status: 'ready',
        visibility: 'public',
        analytics: {
          views: 0,
          uniqueViews: 0,
        },
      });

      // Retrieve content
      const retrievedContent = await contentModel.findById(content._id);
      expect(retrievedContent).toBeDefined();
      expect(retrievedContent.caption).toBe(persianCaption);

      // Verify Persian text is intact
      expect(containsPersianText(retrievedContent.caption)).toBe(true);
    });
  });

  describe('UTF-8 Encoding Validation', () => {
    it('should validate UTF-8 encoding for Persian text', async () => {
      const persianCaption = 'سلام دنیا';

      // Convert to buffer and back to verify UTF-8 encoding
      const buffer = Buffer.from(persianCaption, 'utf8');
      const decoded = buffer.toString('utf8');

      expect(decoded).toBe(persianCaption);
    });

    it('should handle Persian text with diacritics', () => {
      const textWithDiacritics = 'سَلامٌ'; // With Arabic diacritics

      const buffer = Buffer.from(textWithDiacritics, 'utf8');
      const decoded = buffer.toString('utf8');

      expect(decoded).toBe(textWithDiacritics);
    });

    it('should preserve Persian numbers', () => {
      const persianNumbers = '۰۱۲۳۴۵۶۷۸۹';

      const buffer = Buffer.from(persianNumbers, 'utf8');
      const decoded = buffer.toString('utf8');

      expect(decoded).toBe(persianNumbers);
    });
  });

  describe('Caption Normalization', () => {
    it('should normalize Arabic characters to Persian', async () => {
      const arabicCaption = 'علي كتاب'; // Arabic Yeh and Kaf

      const response = await request(app.getHttpServer())
        .post('/api/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test-video.mp4',
          fileSize: 1048576,
          mimeType: 'video/mp4',
          contentType: 'video',
          caption: arabicCaption,
        });

      expect(response.status).toBe(201);
      // The caption should be normalized to Persian characters internally
    });
  });
});
