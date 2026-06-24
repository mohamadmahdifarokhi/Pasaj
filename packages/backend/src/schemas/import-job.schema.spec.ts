import { Connection, Model } from 'mongoose';
import { ImportJob, ImportJobSchema, ImportJobDocument } from './import-job.schema';
import { User, UserSchema } from './user.schema';
import { connectTestDatabase, disconnectTestDatabase } from '../test-utils/test-database';

/**
 * ImportJob Schema Tests
 *
 * Validates the ImportJob Mongoose schema for bulk import tracking.
 * Requirements: 4.1, 4.8
 */
describe('ImportJob Schema', () => {
  let mongoConnection: Connection;
  let importJobModel: Model<ImportJobDocument>;
  let userModel: Model<any>;
  let testUserId: any;

  beforeAll(async () => {
    const { connection } = await connectTestDatabase();
    mongoConnection = connection;

    importJobModel = mongoConnection.model(ImportJob.name, ImportJobSchema);
    userModel = mongoConnection.model(User.name, UserSchema);

    // Create a test user
    const testUser = new userModel({
      email: 'import-test@example.com',
      username: 'importtestuser',
      phone: '09123456780',
      passwordHash: 'hashedpassword',
      profile: { displayName: 'Import Test User' },
      subscription: { plan: 'free', status: 'active' },
      settings: {
        language: 'fa',
        timezone: 'Asia/Tehran',
        notifications: { email: true, push: true, sms: false },
      },
    });
    const savedUser = await testUser.save();
    testUserId = savedUser._id;
  }, 180000);

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  afterEach(async () => {
    await importJobModel.deleteMany({});
  });

  describe('ImportJob Creation', () => {
    it('should create an import job with required fields', async () => {
      const jobData = {
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: {
          contentTypes: ['posts', 'reels'],
          includeCarousels: true,
        },
        status: 'pending',
        progress: { total: 0, completed: 0, failed: 0 },
        server: 'iran',
      };

      const job = new importJobModel(jobData);
      const saved = await job.save();

      expect(saved._id).toBeDefined();
      expect(saved.userId.toString()).toBe(testUserId.toString());
      expect(saved.source).toBe('instagram');
      expect(saved.sourceUsername).toBe('testshop');
      expect(saved.status).toBe('pending');
      expect(saved.server).toBe('iran');
      expect(saved.createdAt).toBeDefined();
      expect(saved.updatedAt).toBeDefined();
    });

    it('should create an import job with all optional fields', async () => {
      const start = new Date('2024-01-01');
      const end = new Date('2024-06-01');

      const jobData = {
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: {
          contentTypes: ['posts'],
          dateRange: { start, end },
          maxItems: 100,
          includeCarousels: false,
        },
        status: 'pending',
        progress: { total: 50, completed: 0, failed: 0, currentItem: 'post_001' },
        server: 'foreign',
        startedAt: new Date(),
      };

      const job = new importJobModel(jobData);
      const saved = await job.save();

      expect(saved.options.dateRange?.start).toEqual(start);
      expect(saved.options.dateRange?.end).toEqual(end);
      expect(saved.options.maxItems).toBe(100);
      expect(saved.options.includeCarousels).toBe(false);
      expect(saved.progress.total).toBe(50);
      expect(saved.progress.currentItem).toBe('post_001');
      expect(saved.server).toBe('foreign');
      expect(saved.startedAt).toBeDefined();
    });

    it('should store items array with correct structure', async () => {
      const jobData = {
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        status: 'processing',
        progress: { total: 2, completed: 1, failed: 0 },
        server: 'iran',
        items: [
          { sourceId: 'ig_001', sourceUrl: 'https://instagram.com/p/001', status: 'completed' },
          { sourceId: 'ig_002', sourceUrl: 'https://instagram.com/p/002', status: 'pending' },
        ],
      };

      const job = new importJobModel(jobData);
      const saved = await job.save();

      expect(saved.items).toHaveLength(2);
      expect(saved.items[0].sourceId).toBe('ig_001');
      expect(saved.items[0].status).toBe('completed');
      expect(saved.items[1].sourceId).toBe('ig_002');
      expect(saved.items[1].status).toBe('pending');
    });

    it('should store errors array with correct structure', async () => {
      const errorTimestamp = new Date();
      const jobData = {
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        status: 'failed',
        progress: { total: 1, completed: 0, failed: 1 },
        server: 'iran',
        errors: [
          { item: 'ig_001', error: 'Download failed: 404', timestamp: errorTimestamp },
        ],
      };

      const job = new importJobModel(jobData);
      const saved = await job.save();

      expect(saved.errors).toHaveLength(1);
      expect(saved.errors[0].item).toBe('ig_001');
      expect(saved.errors[0].error).toBe('Download failed: 404');
      expect(saved.errors[0].timestamp).toBeDefined();
    });
  });

  describe('Default Values', () => {
    it('should default status to pending', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        progress: { total: 0, completed: 0, failed: 0 },
        server: 'iran',
      });
      const saved = await job.save();

      expect(saved.status).toBe('pending');
    });

    it('should default server to iran', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        progress: { total: 0, completed: 0, failed: 0 },
      });
      const saved = await job.save();

      expect(saved.server).toBe('iran');
    });

    it('should default items and errors to empty arrays', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        progress: { total: 0, completed: 0, failed: 0 },
      });
      const saved = await job.save();

      expect(saved.items).toEqual([]);
      expect(saved.errors).toEqual([]);
    });

    it('should default progress counters to 0', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
      });
      const saved = await job.save();

      expect(saved.progress.total).toBe(0);
      expect(saved.progress.completed).toBe(0);
      expect(saved.progress.failed).toBe(0);
    });
  });

  describe('Validation Rules', () => {
    it('should require userId', async () => {
      const job = new importJobModel({
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
      });
      await expect(job.save()).rejects.toThrow();
    });

    it('should require source', async () => {
      const job = new importJobModel({
        userId: testUserId,
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
      });
      await expect(job.save()).rejects.toThrow();
    });

    it('should require sourceUsername', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        options: { contentTypes: ['posts'], includeCarousels: true },
      });
      await expect(job.save()).rejects.toThrow();
    });

    it('should reject invalid source values', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'facebook', // invalid
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
      });
      await expect(job.save()).rejects.toThrow();
    });

    it('should reject invalid status values', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        status: 'invalid_status',
      });
      await expect(job.save()).rejects.toThrow();
    });

    it('should reject invalid server values', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        server: 'usa', // invalid
      });
      await expect(job.save()).rejects.toThrow();
    });

    it('should accept all valid source values', async () => {
      const sources = ['instagram', 'youtube', 'tiktok'] as const;

      for (const source of sources) {
        const job = new importJobModel({
          userId: testUserId,
          source,
          sourceUsername: 'testshop',
          options: { contentTypes: ['posts'], includeCarousels: true },
        });
        const saved = await job.save();
        expect(saved.source).toBe(source);
        await importJobModel.deleteOne({ _id: saved._id });
      }
    });

    it('should accept all valid status values', async () => {
      const statuses = ['pending', 'processing', 'completed', 'failed', 'cancelled'] as const;

      for (const status of statuses) {
        const job = new importJobModel({
          userId: testUserId,
          source: 'instagram',
          sourceUsername: 'testshop',
          options: { contentTypes: ['posts'], includeCarousels: true },
          status,
        });
        const saved = await job.save();
        expect(saved.status).toBe(status);
        await importJobModel.deleteOne({ _id: saved._id });
      }
    });
  });

  describe('Progress Tracking', () => {
    it('should track total, completed, and failed counts', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        progress: { total: 100, completed: 75, failed: 5 },
      });
      const saved = await job.save();

      expect(saved.progress.total).toBe(100);
      expect(saved.progress.completed).toBe(75);
      expect(saved.progress.failed).toBe(5);
    });

    it('should track currentItem being processed', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        progress: { total: 10, completed: 3, failed: 0, currentItem: 'https://instagram.com/p/abc123' },
      });
      const saved = await job.save();

      expect(saved.progress.currentItem).toBe('https://instagram.com/p/abc123');
    });

    it('should update progress on save', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        progress: { total: 10, completed: 0, failed: 0 },
      });
      const saved = await job.save();

      saved.progress.completed = 5;
      saved.progress.failed = 1;
      const updated = await saved.save();

      expect(updated.progress.completed).toBe(5);
      expect(updated.progress.failed).toBe(1);
    });
  });

  describe('Item Status Tracking', () => {
    it('should track item status transitions', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        progress: { total: 1, completed: 0, failed: 0 },
        items: [{ sourceId: 'ig_001', sourceUrl: 'https://instagram.com/p/001', status: 'pending' }],
      });
      const saved = await job.save();

      expect(saved.items[0].status).toBe('pending');

      // Simulate status progression
      saved.items[0].status = 'downloading';
      const updated1 = await saved.save();
      expect(updated1.items[0].status).toBe('downloading');

      updated1.items[0].status = 'completed';
      const updated2 = await updated1.save();
      expect(updated2.items[0].status).toBe('completed');
    });

    it('should store error message on failed item', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        progress: { total: 1, completed: 0, failed: 1 },
        items: [
          {
            sourceId: 'ig_001',
            sourceUrl: 'https://instagram.com/p/001',
            status: 'failed',
            error: 'Media not available',
          },
        ],
      });
      const saved = await job.save();

      expect(saved.items[0].status).toBe('failed');
      expect(saved.items[0].error).toBe('Media not available');
    });
  });

  describe('Timestamps', () => {
    it('should automatically set createdAt and updatedAt', async () => {
      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
      });
      const saved = await job.save();

      expect(saved.createdAt).toBeInstanceOf(Date);
      expect(saved.updatedAt).toBeInstanceOf(Date);
    });

    it('should allow setting startedAt and completedAt', async () => {
      const startedAt = new Date();
      const completedAt = new Date(startedAt.getTime() + 60000);

      const job = new importJobModel({
        userId: testUserId,
        source: 'instagram',
        sourceUsername: 'testshop',
        options: { contentTypes: ['posts'], includeCarousels: true },
        status: 'completed',
        progress: { total: 5, completed: 5, failed: 0 },
        startedAt,
        completedAt,
      });
      const saved = await job.save();

      expect(saved.startedAt).toEqual(startedAt);
      expect(saved.completedAt).toEqual(completedAt);
    });
  });
});
