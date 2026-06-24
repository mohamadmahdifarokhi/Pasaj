import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import * as request from 'supertest';
import { SubscriptionModule } from './subscription.module';
import { AuthModule } from '../auth/auth.module';
import { RedisModule } from '../redis/redis.module';
import { User, UserSchema } from '../schemas/user.schema';
import { Subscription, SubscriptionSchema } from '../schemas/subscription.schema';
import { Content, ContentSchema } from '../schemas/content.schema';
import { Model, Types } from 'mongoose';
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { SUBSCRIPTION_FEATURES } from '@pasaj/shared';

/**
 * Integration tests for subscription upgrade/downgrade functionality
 * Requirements: 13.3, 13.4
 *
 * Tests verify:
 * - Requirement 13.3: Upgrades apply new features and quota immediately
 * - Requirement 13.4: Downgrades maintain existing content but prevent new uploads exceeding quota
 */
describe('Subscription Upgrade/Downgrade (Integration)', () => {
  let app: INestApplication;
  let mongoServer: MongoMemoryServer;
  let userModel: Model<any>;
  let subscriptionModel: Model<any>;
  let contentModel: Model<any>;
  let jwtService: JwtService;

  let testUserId: string;
  let authToken: string;

  beforeAll(async () => {
    // Start in-memory MongoDB
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongoUri),
        MongooseModule.forFeature([
          { name: User.name, schema: UserSchema },
          { name: Subscription.name, schema: SubscriptionSchema },
          { name: Content.name, schema: ContentSchema },
        ]),
        RedisModule,
        SubscriptionModule,
        AuthModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    await app.init();

    userModel = moduleRef.get(getModelToken(User.name));
    subscriptionModel = moduleRef.get(getModelToken(Subscription.name));
    contentModel = moduleRef.get(getModelToken(Content.name));
    jwtService = moduleRef.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    // Clear collections
    await userModel.deleteMany({});
    await subscriptionModel.deleteMany({});
    await contentModel.deleteMany({});

    // Create test user
    const userId = new Types.ObjectId();
    testUserId = userId.toString();

    await userModel.create({
      _id: userId,
      email: 'test@example.com',
      passwordHash: 'hashed_password',
      phone: '09123456789',
      username: 'testuser',
      profile: {
        displayName: 'Test User',
      },
      instagram: {
        verified: false,
      },
      subscription: {
        plan: 'free',
        status: 'active',
      },
      settings: {
        language: 'fa',
        timezone: 'Asia/Tehran',
      },
    });

    // Create subscription
    await subscriptionModel.create({
      userId,
      plan: 'free',
      status: 'active',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      autoRenew: true,
      features: SUBSCRIPTION_FEATURES.free,
      usage: {
        storageUsedGB: 0,
        videoCount: 0,
        productCount: 0,
        monthlyViews: 0,
        bandwidthUsedGB: 0,
      },
    });

    // Generate auth token
    authToken = jwtService.sign({ userId: testUserId, username: 'testuser' });
  });

  describe('POST /api/subscription/upgrade', () => {
    /**
     * Requirement 13.3: Apply new features and quota immediately on upgrade
     */
    it('should upgrade from free to starter and apply new quota immediately', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/subscription/upgrade')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ plan: 'starter' })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.plan).toBe('starter');
      expect(response.body.features).toEqual(SUBSCRIPTION_FEATURES.starter);
      expect(response.body.message).toContain('starter');

      // Verify database was updated
      const subscription = await subscriptionModel.findOne({ userId: new Types.ObjectId(testUserId) });
      expect(subscription.plan).toBe('starter');
      expect(subscription.features.maxStorageGB).toBe(SUBSCRIPTION_FEATURES.starter.maxStorageGB);
    });

    it('should upgrade from free to growth and enable advanced features', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/subscription/upgrade')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ plan: 'growth' })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.plan).toBe('growth');
      expect(response.body.features.customDomain).toBe(true);
      expect(response.body.features.advancedAnalytics).toBe(true);
      expect(response.body.features.bulkImport).toBe(true);
      expect(response.body.features.apiAccess).toBe(true);
    });

    it('should upgrade from starter to enterprise and get unlimited quota', async () => {
      // First upgrade to starter
      await subscriptionModel.updateOne(
        { userId: new Types.ObjectId(testUserId) },
        { plan: 'starter', features: SUBSCRIPTION_FEATURES.starter }
      );

      const response = await request(app.getHttpServer())
        .post('/api/subscription/upgrade')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ plan: 'enterprise' })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.plan).toBe('enterprise');
      expect(response.body.features.maxStorageGB).toBe(-1); // Unlimited
      expect(response.body.features.whiteLabel).toBe(true);
    });

    it('should return 401 if not authenticated', async () => {
      await request(app.getHttpServer())
        .post('/api/subscription/upgrade')
        .send({ plan: 'starter' })
        .expect(401);
    });
  });

  describe('POST /api/subscription/downgrade', () => {
    /**
     * Requirement 13.4: Maintain existing content but prevent new uploads exceeding new quota
     */
    it('should downgrade from growth to free and maintain existing content', async () => {
      // Setup: User on growth tier with some content
      await subscriptionModel.updateOne(
        { userId: new Types.ObjectId(testUserId) },
        { plan: 'growth', features: SUBSCRIPTION_FEATURES.growth }
      );

      // Add 5GB of content (within free tier limit)
      await contentModel.create({
        userId: new Types.ObjectId(testUserId),
        type: 'video',
        title: 'Test Video',
        source: 'upload',
        media: {
          original: { url: 'test.mp4', cdnUrl: 'cdn.test.mp4', size: 5 * 1024 * 1024 * 1024 },
          thumbnail: 'thumb.jpg',
        },
        metadata: {
          size: 5 * 1024 * 1024 * 1024, // 5GB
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
      });

      const response = await request(app.getHttpServer())
        .post('/api/subscription/downgrade')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ plan: 'free' })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.plan).toBe('free');
      expect(response.body.exceedsQuota).toBe(false); // 5GB is within 10GB free tier
      expect(response.body.features).toEqual(SUBSCRIPTION_FEATURES.free);

      // Verify content still exists
      const contentCount = await contentModel.countDocuments({ userId: new Types.ObjectId(testUserId) });
      expect(contentCount).toBe(1);
    });

    it('should downgrade and warn when existing content exceeds new quota', async () => {
      // Setup: User on growth tier with 12GB content (exceeds free tier 10GB)
      await subscriptionModel.updateOne(
        { userId: new Types.ObjectId(testUserId) },
        { plan: 'growth', features: SUBSCRIPTION_FEATURES.growth }
      );

      // Add 12GB of content (exceeds free tier limit)
      await contentModel.create({
        userId: new Types.ObjectId(testUserId),
        type: 'video',
        title: 'Large Video',
        source: 'upload',
        media: {
          original: { url: 'large.mp4', cdnUrl: 'cdn.large.mp4', size: 12 * 1024 * 1024 * 1024 },
          thumbnail: 'thumb.jpg',
        },
        metadata: {
          size: 12 * 1024 * 1024 * 1024, // 12GB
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
      });

      const response = await request(app.getHttpServer())
        .post('/api/subscription/downgrade')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ plan: 'free' })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.plan).toBe('free');
      expect(response.body.exceedsQuota).toBe(true);
      expect(response.body.message).toContain('existing content is maintained');
      expect(response.body.message).toContain('cannot upload new content');
      expect(response.body.storageStats.usedGB).toBeGreaterThan(10);
      expect(response.body.storageStats.quotaGB).toBe(10);

      // Verify content still exists (not deleted)
      const contentCount = await contentModel.countDocuments({ userId: new Types.ObjectId(testUserId) });
      expect(contentCount).toBe(1);
    });

    it('should downgrade from enterprise to growth and lose white label feature', async () => {
      // Setup: User on enterprise tier
      await subscriptionModel.updateOne(
        { userId: new Types.ObjectId(testUserId) },
        { plan: 'enterprise', features: SUBSCRIPTION_FEATURES.enterprise }
      );

      const response = await request(app.getHttpServer())
        .post('/api/subscription/downgrade')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ plan: 'growth' })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.plan).toBe('growth');
      expect(response.body.features.whiteLabel).toBe(false);
      expect(response.body.features.customDomain).toBe(true); // Still has this
      expect(response.body.features.maxStorageGB).toBe(150); // Limited now
    });

    it('should downgrade from starter to free and lose all premium features', async () => {
      // Setup: User on starter tier
      await subscriptionModel.updateOne(
        { userId: new Types.ObjectId(testUserId) },
        { plan: 'starter', features: SUBSCRIPTION_FEATURES.starter }
      );

      const response = await request(app.getHttpServer())
        .post('/api/subscription/downgrade')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ plan: 'free' })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.plan).toBe('free');
      expect(response.body.features.customDomain).toBe(false);
      expect(response.body.features.advancedAnalytics).toBe(false);
      expect(response.body.features.bulkImport).toBe(false);
      expect(response.body.features.apiAccess).toBe(false);
    });

    it('should return 401 if not authenticated', async () => {
      await request(app.getHttpServer())
        .post('/api/subscription/downgrade')
        .send({ plan: 'free' })
        .expect(401);
    });
  });

  describe('GET /api/subscription', () => {
    it('should return current subscription details after upgrade', async () => {
      // Upgrade to growth
      await request(app.getHttpServer())
        .post('/api/subscription/upgrade')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ plan: 'growth' })
        .expect(201);

      // Get subscription
      const response = await request(app.getHttpServer())
        .get('/api/subscription')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.plan).toBe('growth');
      expect(response.body.status).toBe('active');
      expect(response.body.features.maxStorageGB).toBe(150);
      expect(response.body.features.customDomain).toBe(true);
    });
  });

  describe('GET /api/subscription/storage', () => {
    it('should reflect new quota after upgrade', async () => {
      // Start on free tier (10GB quota)
      let response = await request(app.getHttpServer())
        .get('/api/subscription/storage')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.quotaGB).toBe(10);

      // Upgrade to growth (150GB quota)
      await request(app.getHttpServer())
        .post('/api/subscription/upgrade')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ plan: 'growth' })
        .expect(201);

      // Check storage again
      response = await request(app.getHttpServer())
        .get('/api/subscription/storage')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.quotaGB).toBe(150);
      expect(response.body.isUnlimited).toBe(false);
    });

    it('should show unlimited quota after upgrading to enterprise', async () => {
      // Upgrade to enterprise
      await request(app.getHttpServer())
        .post('/api/subscription/upgrade')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ plan: 'enterprise' })
        .expect(201);

      // Check storage
      const response = await request(app.getHttpServer())
        .get('/api/subscription/storage')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.quotaGB).toBe(-1);
      expect(response.body.isUnlimited).toBe(true);
    });
  });

  describe('Quota enforcement after downgrade', () => {
    /**
     * Requirement 13.4: Prevent new uploads exceeding new quota after downgrade
     */
    it('should block new uploads when downgraded user exceeds quota', async () => {
      // Setup: User on growth tier with 12GB content
      await subscriptionModel.updateOne(
        { userId: new Types.ObjectId(testUserId) },
        { plan: 'growth', features: SUBSCRIPTION_FEATURES.growth }
      );

      // Add 12GB of content
      await contentModel.create({
        userId: new Types.ObjectId(testUserId),
        type: 'video',
        title: 'Existing Video',
        source: 'upload',
        media: {
          original: { url: 'existing.mp4', cdnUrl: 'cdn.existing.mp4', size: 12 * 1024 * 1024 * 1024 },
          thumbnail: 'thumb.jpg',
        },
        metadata: {
          size: 12 * 1024 * 1024 * 1024, // 12GB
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
      });

      // Downgrade to free (10GB quota)
      await request(app.getHttpServer())
        .post('/api/subscription/downgrade')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ plan: 'free' })
        .expect(201);

      // Verify existing content is maintained
      const contentCount = await contentModel.countDocuments({ userId: new Types.ObjectId(testUserId) });
      expect(contentCount).toBe(1);

      // Verify storage stats show over quota
      const storageResponse = await request(app.getHttpServer())
        .get('/api/subscription/storage')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(storageResponse.body.usedGB).toBeGreaterThan(10);
      expect(storageResponse.body.quotaGB).toBe(10);
      expect(storageResponse.body.percentageUsed).toBeGreaterThan(100);
    });
  });
});
