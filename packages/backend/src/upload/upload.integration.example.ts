/**
 * Integration Test Example for Chunk Upload Flow
 *
 * This file demonstrates how to test the complete upload flow:
 * 1. Initiate upload session (Task 4.1)
 * 2. Upload chunks (Task 4.2)
 * 3. Verify progress tracking
 *
 * To run this as an actual test, rename to upload.integration.spec.ts
 * and ensure you have a test database configured.
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { UploadModule } from './upload.module';
import { AuthModule } from '../auth/auth.module';
import { RedisModule } from '../redis/redis.module';

describe('Upload Integration Test (Example)', () => {
  let app: INestApplication;
  let authToken: string;
  let userId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: '.env.test',
        }),
        MongooseModule.forRoot(process.env.MONGODB_URI || 'mongodb://localhost:27017/pasaj-test'),
        RedisModule,
        AuthModule,
        UploadModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    // Register a test user and get auth token
    const registerResponse = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'test@example.com',
        password: 'Test123!@#',
        phone: '+989123456789',
        instagramHandle: 'testuser',
      });

    // Login to get token
    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'test@example.com',
        password: 'Test123!@#',
      });

    authToken = loginResponse.body.accessToken;
    userId = loginResponse.body.user.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Complete Upload Flow', () => {
    it('should successfully upload a file in chunks', async () => {
      // Step 1: Initiate upload
      const fileSize = 10485760; // 10MB
      const chunkSize = 5242880; // 5MB
      const totalChunks = Math.ceil(fileSize / chunkSize); // 2 chunks

      const initiateResponse = await request(app.getHttpServer())
        .post('/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test-video.mp4',
          fileSize,
          mimeType: 'video/mp4',
          contentType: 'video',
          chunkSize,
          title: 'Test Video',
          description: 'Integration test video',
          tags: ['test', 'integration'],
        })
        .expect(201);

      const { sessionId, uploadUrls } = initiateResponse.body;

      expect(sessionId).toBeDefined();
      expect(uploadUrls).toHaveLength(totalChunks);

      // Step 2: Upload first chunk
      const chunk1 = Buffer.alloc(chunkSize, 'a'); // 5MB of 'a'

      const chunk1Response = await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/0`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk1, 'chunk-0')
        .expect(200);

      expect(chunk1Response.body).toMatchObject({
        sessionId,
        chunkIndex: 0,
        status: 'stored',
        progress: 50, // 1 out of 2 chunks
        uploadedChunks: 1,
        totalChunks: 2,
      });

      // Step 3: Check session status
      const statusResponse = await request(app.getHttpServer())
        .get(`/upload/session/${sessionId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(statusResponse.body).toMatchObject({
        sessionId,
        status: 'uploading',
        progress: 50,
        uploadedChunks: [0],
        totalChunks: 2,
      });

      // Step 4: Upload second chunk
      const chunk2Size = fileSize - chunkSize; // Remaining bytes
      const chunk2 = Buffer.alloc(chunk2Size, 'b');

      const chunk2Response = await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/1`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk2, 'chunk-1')
        .expect(200);

      expect(chunk2Response.body).toMatchObject({
        sessionId,
        chunkIndex: 1,
        status: 'stored',
        progress: 100, // 2 out of 2 chunks
        uploadedChunks: 2,
        totalChunks: 2,
      });

      // Step 5: Verify final status
      const finalStatusResponse = await request(app.getHttpServer())
        .get(`/upload/session/${sessionId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(finalStatusResponse.body).toMatchObject({
        sessionId,
        status: 'uploading',
        progress: 100,
        uploadedChunks: [0, 1],
        totalChunks: 2,
      });
    });

    it('should reject chunk upload for wrong user', async () => {
      // Create another user
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'other@example.com',
          password: 'Test123!@#',
          phone: '+989123456788',
          instagramHandle: 'otheruser',
        });

      const otherLoginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'other@example.com',
          password: 'Test123!@#',
        });

      const otherToken = otherLoginResponse.body.accessToken;

      // Create session with first user
      const initiateResponse = await request(app.getHttpServer())
        .post('/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.mp4',
          fileSize: 5242880,
          mimeType: 'video/mp4',
          contentType: 'video',
        })
        .expect(201);

      const { sessionId } = initiateResponse.body;

      // Try to upload chunk with second user
      const chunk = Buffer.alloc(1024, 'x');

      await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/0`)
        .set('Authorization', `Bearer ${otherToken}`)
        .attach('chunk', chunk, 'chunk-0')
        .expect(403); // Forbidden
    });

    it('should reject invalid chunk index', async () => {
      const initiateResponse = await request(app.getHttpServer())
        .post('/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.mp4',
          fileSize: 10485760,
          mimeType: 'video/mp4',
          contentType: 'video',
          chunkSize: 5242880,
        })
        .expect(201);

      const { sessionId } = initiateResponse.body;
      const chunk = Buffer.alloc(1024, 'x');

      // Try to upload chunk with invalid index
      await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/10`) // Only 2 chunks expected (0, 1)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk, 'chunk-10')
        .expect(400); // Bad Request
    });

    it('should handle duplicate chunk uploads', async () => {
      const initiateResponse = await request(app.getHttpServer())
        .post('/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.mp4',
          fileSize: 10485760,
          mimeType: 'video/mp4',
          contentType: 'video',
          chunkSize: 5242880,
        })
        .expect(201);

      const { sessionId } = initiateResponse.body;
      const chunk = Buffer.alloc(5242880, 'x');

      // Upload chunk first time
      await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/0`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk, 'chunk-0')
        .expect(200);

      // Upload same chunk again (should succeed but not duplicate in progress)
      const response = await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/0`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk, 'chunk-0')
        .expect(200);

      // Progress should still be 50% (1 out of 2 chunks)
      expect(response.body.progress).toBe(50);
      expect(response.body.uploadedChunks).toBe(1);
    });
  });

  describe('Session Management', () => {
    it('should cancel upload session', async () => {
      const initiateResponse = await request(app.getHttpServer())
        .post('/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.mp4',
          fileSize: 5242880,
          mimeType: 'video/mp4',
          contentType: 'video',
        })
        .expect(201);

      const { sessionId } = initiateResponse.body;

      // Cancel session
      await request(app.getHttpServer())
        .post(`/upload/session/${sessionId}/cancel`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      // Try to upload chunk to cancelled session
      const chunk = Buffer.alloc(1024, 'x');

      await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/0`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk, 'chunk-0')
        .expect(400); // Bad Request - session cancelled
    });
  });
});
