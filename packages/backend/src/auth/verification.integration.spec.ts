import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import request from 'supertest';
import { AuthModule } from './auth.module';
import { RedisModule } from '../redis/redis.module';
import { VerificationMethod } from '../schemas/verification-request.schema';

describe('Verification System Integration Tests (Task 3.1)', () => {
  let app: INestApplication;
  let accessToken: string;
  let csrfToken: string;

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
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/verification/request', () => {
    beforeAll(async () => {
      // Register and login a test user
      const email = `test-verification-${Date.now()}@example.com`;
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email,
          password: 'Test1234!',
          phone: '+989123456789',
          instagramHandle: 'test_user',
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
       .send({
          email,
          password: 'Test1234!',
        });

      // Extract tokens from cookies
      const cookies = loginResponse.headers['set-cookie'];
      const accessTokenCookie = cookies.find((c: string) => c.startsWith('access_token='));
      accessToken = accessTokenCookie?.split(';')[0].split('=')[1] || '';
      csrfToken = loginResponse.body.csrfToken;
    });

    it('should create a verification request with verification code method', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/verification/request')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({
          instagramUsername: 'test_instagram_user',
          method: VerificationMethod.VERIFICATION_CODE,
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.instagramUsername).toBe('test_instagram_user');
      expect(response.body.method).toBe(VerificationMethod.VERIFICATION_CODE);
      expect(response.body.status).toBe('pending');
      expect(response.body.verificationCode).toBeDefined();
      expect(response.body.verificationCode).toHaveLength(8);
      expect(response.body.verificationCode).toMatch(/^[A-Z2-9]+$/);
      expect(response.body.expiresAt).toBeDefined();
    });

    it('should create a verification request with bio link method', async () => {
      const email = `test-bio-${Date.now()}@example.com`;
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email,
          password: 'Test1234!',
          phone: '+989123456790',
          instagramHandle: 'test_user_bio',
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email,
          password: 'Test1234!',
        });

      const cookies = loginResponse.headers['set-cookie'];
      const newAccessToken = cookies.find((c: string) => c.startsWith('access_token='))
        ?.split(';')[0].split('=')[1] || '';
      const newCsrfToken = loginResponse.body.csrfToken;

      const response = await request(app.getHttpServer())
        .post('/auth/verification/request')
        .set('Cookie', [`access_token=${newAccessToken}`])
        .set('X-CSRF-Token', newCsrfToken)
        .send({
          instagramUsername: 'test_bio_user',
          method: VerificationMethod.BIO_LINK,
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.method).toBe(VerificationMethod.BIO_LINK);
      expect(response.body.verificationUrl).toBeDefined();
      expect(response.body.verificationUrl).toContain('/verify/');
    });

    it('should reject verification request without authentication', async () => {
      await request(app.getHttpServer())
        .post('/auth/verification/request')
        .send({
          instagramUsername: 'test_user',
          method: VerificationMethod.VERIFICATION_CODE,
        })
        .expect(401);
    });

    it('should reject verification request with invalid Instagram username', async () => {
      await request(app.getHttpServer())
        .post('/auth/verification/request')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({
          instagramUsername: 'invalid username with spaces',
          method: VerificationMethod.VERIFICATION_CODE,
        })
        .expect(400);
    });

    it('should reject verification request with invalid method', async () => {
      await request(app.getHttpServer())
        .post('/auth/verification/request')
        .set('Cookie', [`access_token=${accessToken}`])
        .set('X-CSRF-Token', csrfToken)
        .send({
          instagramUsername: 'test_user',
          method: 'invalid_method',
        })
        .expect(400);
    });

    it('should reject duplicate verification request for same user', async () => {
      const email = `test-duplicate-${Date.now()}@example.com`;
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email,
          password: 'Test1234!',
          phone: '+989123456791',
          instagramHandle: 'test_duplicate',
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email,
          password: 'Test1234!',
        });

      const cookies = loginResponse.headers['set-cookie'];
      const newAccessToken= cookies.find((c: string) => c.startsWith('access_token='))
        ?.split(';')[0].split('=')[1] || '';
      const newCsrfToken = loginResponse.body.csrfToken;

      // First request should succeed
      await request(app.getHttpServer())
        .post('/auth/verification/request')
        .set('Cookie', [`access_token=${newAccessToken}`])
        .set('X-CSRF-Token', newCsrfToken)
        .send({
          instagramUsername: 'test_duplicate_user',
          method: VerificationMethod.VERIFICATION_CODE,
        })
        .expect(201);

      // Second request should fail
      await request(app.getHttpServer())
        .post('/auth/verification/request')
        .set('Cookie', [`access_token=${newAccessToken}`])
        .set('X-CSRF-Token', newCsrfToken)
        .send({
          instagramUsername: 'test_duplicate_user',
          method: VerificationMethod.VERIFICATION_CODE,
        })
        .expect(409);
    });
  });

  describe('GET /auth/verification/active', () => {
    it('should return active verification request', async () => {
      const email = `test-active-${Date.now()}@example.com`;
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email,
          password: 'Test1234!',
          phone: '+989123456792',
          instagramHandle: 'test_active',
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email,
          password: 'Test1234!',
        });

      const cookies = loginResponse.headers['set-cookie'];
      const newAccessToken = cookies.find((c: string) => c.startsWith('access_token='))
        ?.split(';')[0].split('=')[1] || '';

      // Create verification request
      await request(app.getHttpServer())
        .post('/auth/verification/request')
        .set('Cookie', [`access_token=${newAccessToken}`])
        .set('X-CSRF-Token', loginResponse.body.csrfToken)
        .send({
          instagramUsername: 'test_active_user',
          method: VerificationMethod.VERIFICATION_CODE,
        });

      // Get active verification request
      const response = await request(app.getHttpServer())
        .get('/auth/verification/active')
        .set('Cookie', [`access_token=${newAccessToken}`])
        .expect(200);

      expect(response.body.verificationRequest).toBeDefined();
      expect(response.body.verificationRequest.instagramUsername).toBe('test_active_user');
      expect(response.body.verificationRequest.status).toBe('pending');
      expect(response.body.verificationRequest.attempts).toBeDefined();
      expect(Array.isArray(response.body.verificationRequest.attempts)).toBe(true);
    });

    it('should return null when no active verification request exists', async () => {
      const email = `test-no-active-${Date.now()}@example.com`;
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email,
          password: 'Test1234!',
          phone: '+989123456793',
          instagramHandle: 'test_no_active',
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email,
          password: 'Test1234!',
        });

      const cookies = loginResponse.headers['set-cookie'];
      const newAccessToken = cookies.find((c: string) => c.startsWith('access_token='))
        ?.split(';')[0].split('=')[1] || '';

      const response = await request(app.getHttpServer())
        .get('/auth/verification/active')
        .set('Cookie', [`access_token=${newAccessToken}`])
        .expect(200);

      expect(response.body.verificationRequest).toBeNull();
    });

    it('should reject request without authentication', async () => {
      await request(app.getHttpServer())
        .get('/auth/verification/active')
        .expect(401);
    });
  });

  describe('Verification Code Generation', () => {
    it('should generate unique 8-character alphanumeric codes', async () => {
      const codes = new Set<string>();
      const numCodes = 10;

      for (let i = 0; i < numCodes; i++) {
        const email = `test-code-${Date.now()}-${i}@example.com`;
        await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email,
            password: 'Test1234!',
            phone: `+9891234567${90 + i}`,
            instagramHandle: `test_code_${i}`,
          });

        const loginResponse = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email,
            password: 'Test1234!',
          });

        const cookies = loginResponse.headers['set-cookie'];
        const newAccessToken = cookies.find((c: string) => c.startsWith('access_token='))
          ?.split(';')[0].split('=')[1] || '';

        const response = await request(app.getHttpServer())
          .post('/auth/verification/request')
          .set('Cookie', [`access_token=${newAccessToken}`])
          .set('X-CSRF-Token', loginResponse.body.csrfToken)
          .send({
            instagramUsername: `test_code_user_${i}`,
            method: VerificationMethod.VERIFICATION_CODE,
          });

        codes.add(response.body.verificationCode);
      }

      // All codes should be unique
      expect(codes.size).toBe(numCodes);

      // All codes should be 8 characters
      codes.forEach(code => {
        expect(code).toHaveLength(8);
        expect(code).toMatch(/^[A-Z2-9]+$/);
      });
    });
  });

  describe('Verification Attempts Tracking', () => {
    it('should track verification attempts with timestamps', async () => {
      const email = `test-attempts-${Date.now()}@example.com`;
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email,
          password: 'Test1234!',
          phone: '+989123456794',
          instagramHandle: 'test_attempts',
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email,
          password: 'Test1234!',
        });

      const cookies = loginResponse.headers['set-cookie'];
      const newAccessToken = cookies.find((c: string) => c.startsWith('access_token='))
        ?.split(';')[0].split('=')[1] || '';

      // Create verification request
      await request(app.getHttpServer())
        .post('/auth/verification/request')
        .set('Cookie', [`access_token=${newAccessToken}`])
        .set('X-CSRF-Token', loginResponse.body.csrfToken)
        .send({
          instagramUsername: 'test_attempts_user',
          method: VerificationMethod.VERIFICATION_CODE,
        });

      // Get active verification request
      const response = await request(app.getHttpServer())
        .get('/auth/verification/active')
        .set('Cookie', [`access_token=${newAccessToken}`])
        .expect(200);

      expect(response.body.verificationRequest.attempts).toBeDefined();
      expect(response.body.verificationRequest.attempts.length).toBeGreaterThan(0);

      const firstAttempt = response.body.verificationRequest.attempts[0];
      expect(firstAttempt).toHaveProperty('timestamp');
      expect(firstAttempt).toHaveProperty('method');
      expect(firstAttempt).toHaveProperty('status');
      expect(new Date(firstAttempt.timestamp)).toBeInstanceOf(Date);
    });
  });
});

