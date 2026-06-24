/**
 * Integration Test for Upload Resume Functionality
 * Requirements: 3.9 (Resume interrupted uploads)
 *
 * This test verifies that the resume endpoint correctly:
 * - Returns upload session status
 * - Lists completed chunks
 * - Identifies missing chunks
 * - Allows client to resume from last successful chunk
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import * as request from 'supertest';
import { UploadModule } from './upload.module';
import { AuthModule } from '../auth/auth.module';
import { RedisModule } from '../redis/redis.module';
import { UploadService } from './upload.service';
import { Types } from 'mongoose';

describe('Upload Resume Integration Test', () => {
  let app: INestApplication;
  let uploadService: UploadService;
  let authToken: string;
  let userId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: '.env.test',
        }),
        MongooseModule.forRoot(
          process.env.MONGODB_URI || 'mongodb://localhost:27017/pasaj-test',
        ),
        RedisModule,
        AuthModule,
        UploadModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    uploadService = moduleFixture.get<UploadService>(UploadService);

    // Register and login a test user
    try {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'resume-test@example.com',
          password: 'Test123!@#',
          phone: '+989123456789',
          instagramHandle: 'resumetestuser',
        });
    } catch (error) {
      // User might already exist from previous test run
    }

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'resume-test@example.com',
        password: 'Test123!@#',
      });

    authToken = loginResponse.body.accessToken;
    userId = loginResponse.body.user.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Resume Upload Endpoint', () => {
    it('should resume upload and return missing chunks', async () => {
      // Step 1: Initiate upload
      const initiateResponse = await request(app.getHttpServer())
        .post('/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'resume-test-video.mp4',
          fileSize: 20971520, // 20MB
          mimeType: 'video/mp4',
          contentType: 'video',
          chunkSize: 5242880, // 5MB chunks = 4 total chunks
          title: 'Resume Test Video',
        })
        .expect(201);

      const { sessionId, totalChunks } = initiateResponse.body;
      expect(totalChunks).toBe(4);

      // Step 2: Upload first 2 chunks
      const chunk1 = Buffer.alloc(5242880, 'a');
      await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/0`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk1, 'chunk-0')
        .expect(200);

      const chunk2 = Buffer.alloc(5242880, 'b');
      await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/1`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk2, 'chunk-1')
        .expect(200);

      // Step 3: Simulate network interruption - call resume endpoint
      const resumeResponse = await request(app.getHttpServer())
        .get(`/upload/resume/${sessionId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      // Verify resume response
      expect(resumeResponse.body).toMatchObject({
        sessionId,
        fileName: 'resume-test-video.mp4',
        fileSize: 20971520,
        mimeType: 'video/mp4',
        contentType: 'video',
        totalChunks: 4,
        chunkSize: 5242880,
        uploadedChunks: [0, 1],
        missingChunks: [2, 3],
        status: 'uploading',
        progress: 50, // 2 out of 4 chunks
        canResume: true,
      });

      expect(resumeResponse.body.message).toContain('2 remaining chunk(s)');

      // Step 4: Resume by uploading missing chunks
      const chunk3 = Buffer.alloc(5242880, 'c');
      await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/2`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk3, 'chunk-2')
        .expect(200);

      // Step 5: Check resume status again
      const resumeResponse2 = await request(app.getHttpServer())
        .get(`/upload/resume/${sessionId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(resumeResponse2.body).toMatchObject({
        uploadedChunks: [0, 1, 2],
        missingChunks: [3],
        progress: 75, // 3 out of 4 chunks
        canResume: true,
      });

      expect(resumeResponse2.body.message).toContain('1 remaining chunk(s)');

      // Step 6: Upload final chunk
      const chunk4 = Buffer.alloc(5242880, 'd');
      await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/3`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk4, 'chunk-3')
        .expect(200);

      // Step 7: Verify all chunks uploaded
      const resumeResponse3 = await request(app.getHttpServer())
        .get(`/upload/resume/${sessionId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(resumeResponse3.body).toMatchObject({
        uploadedChunks: [0, 1, 2, 3],
        missingChunks: [],
        progress: 100,
        canResume: true,
      });

      expect(resumeResponse3.body.message).toContain('All chunks uploaded');
    });

    it('should indicate session cannot be resumed if expired', async () => {
      // Create a session that's already expired
      const initiateResponse = await request(app.getHttpServer())
        .post('/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'expired-test.mp4',
          fileSize: 10485760,
          mimeType: 'video/mp4',
          contentType: 'video',
        })
        .expect(201);

      const { sessionId } = initiateResponse.body;

      // Manually expire the session by updating it in the database
      const session = await uploadService.getSession(sessionId);
      if (session) {
        session.expiresAt = new Date(Date.now() - 1000); // Expired 1 second ago
        await session.save();
      }

      // Try to resume
      const resumeResponse = await request(app.getHttpServer())
        .get(`/upload/resume/${sessionId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(resumeResponse.body.canResume).toBe(false);
      expect(resumeResponse.body.message).toContain('expired');
    });

    it('should indicate session cannot be resumed if completed', async () => {
      // Create and complete a session
      const initiateResponse = await request(app.getHttpServer())
        .post('/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'completed-test.mp4',
          fileSize: 5242880,
          mimeType: 'video/mp4',
          contentType: 'video',
        })
        .expect(201);

      const { sessionId } = initiateResponse.body;

      // Mark session as completed
      await uploadService.completeSession(sessionId, new Types.ObjectId().toString());

      // Try to resume
      const resumeResponse = await request(app.getHttpServer())
        .get(`/upload/resume/${sessionId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(resumeResponse.body.canResume).toBe(false);
      expect(resumeResponse.body.status).toBe('completed');
      expect(resumeResponse.body.message).toContain('already been completed');
    });

    it('should reject resume request from different user', async () => {
      // Create session with first user
      const initiateResponse = await request(app.getHttpServer())
        .post('/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'ownership-test.mp4',
          fileSize: 5242880,
          mimeType: 'video/mp4',
          contentType: 'video',
        })
        .expect(201);

      const { sessionId } = initiateResponse.body;

      // Register and login as different user
      try {
        await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'other-resume-test@example.com',
            password: 'Test123!@#',
            phone: '+989123456788',
            instagramHandle: 'otherresumeuser',
          });
      } catch (error) {
        // User might already exist
      }

      const otherLoginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'other-resume-test@example.com',
          password: 'Test123!@#',
        });

      const otherToken = otherLoginResponse.body.accessToken;

      // Try to resume with different user
      await request(app.getHttpServer())
        .get(`/upload/resume/${sessionId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403); // Forbidden
    });

    it('should handle resume with no chunks uploaded yet', async () => {
      // Create session but don't upload any chunks
      const initiateResponse = await request(app.getHttpServer())
        .post('/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'no-chunks-test.mp4',
          fileSize: 10485760,
          mimeType: 'video/mp4',
          contentType: 'video',
          chunkSize: 5242880,
        })
        .expect(201);

      const { sessionId, totalChunks } = initiateResponse.body;

      // Try to resume immediately
      const resumeResponse = await request(app.getHttpServer())
        .get(`/upload/resume/${sessionId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(resumeResponse.body).toMatchObject({
        uploadedChunks: [],
        missingChunks: [0, 1],
        progress: 0,
        canResume: true,
      });

      expect(resumeResponse.body.missingChunks).toHaveLength(totalChunks);
    });

    it('should handle resume with chunks uploaded out of order', async () => {
      // Create session
      const initiateResponse = await request(app.getHttpServer())
        .post('/upload/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'out-of-order-test.mp4',
          fileSize: 20971520, // 20MB
          mimeType: 'video/mp4',
          contentType: 'video',
          chunkSize: 5242880, // 4 chunks
        })
        .expect(201);

      const { sessionId } = initiateResponse.body;

      // Upload chunks out of order: 3, 1, 0
      const chunk3 = Buffer.alloc(5242880, 'd');
      await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/3`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk3, 'chunk-3')
        .expect(200);

      const chunk1 = Buffer.alloc(5242880, 'b');
      await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/1`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk1, 'chunk-1')
        .expect(200);

      const chunk0 = Buffer.alloc(5242880, 'a');
      await request(app.getHttpServer())
        .post(`/upload/chunk/${sessionId}/0`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('chunk', chunk0, 'chunk-0')
        .expect(200);

      // Resume should correctly identify missing chunk 2
      const resumeResponse = await request(app.getHttpServer())
        .get(`/upload/resume/${sessionId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(resumeResponse.body.uploadedChunks).toHaveLength(3);
      expect(resumeResponse.body.missingChunks).toEqual([2]);
      expect(resumeResponse.body.progress).toBe(75);
    });
  });
});
