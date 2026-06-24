import { Test, TestingModule } from '@nestjs/testing';
import { MongooseModule } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Connection, connect, Model } from 'mongoose';
import { Subscription, SubscriptionSchema } from './subscription.schema';

describe('Subscription Schema', () => {
  let mongod: MongoMemoryServer;
  let mongoConnection: Connection;
  let subscriptionModel: Model<Subscription>;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    mongoConnection = (await connect(uri)).connection;
    subscriptionModel = mongoConnection.model(Subscription.name, SubscriptionSchema);
  });

  afterAll(async () => {
    await mongoConnection.dropDatabase();
    await mongoConnection.close();
    await mongod.stop();
  });

  afterEach(async () => {
    const collections = mongoConnection.collections;
    for (const key in collections) {
      const collection = collections[key];
      await collection.deleteMany({});
    }
  });

  describe('Subscription Tiers', () => {
    it('should create a Free tier subscription', async () => {
      const subscription = new subscriptionModel({
        userId: '507f1f77bcf86cd799439011',
        plan: 'free',
        status: 'active',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        autoRenew: true,
        features: {
          maxStorageGB: 10,
          maxVideos: 50,
          maxProducts: 100,
          customDomain: false,
          advancedAnalytics: false,
          prioritySupport: false,
          whiteLabel: false,
          apiAccess: false,
          bulkImport: false,
        },
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
      });

      const savedSubscription = await subscription.save();
      expect(savedSubscription.plan).toBe('free');
      expect(savedSubscription.features.maxStorageGB).toBe(10);
      expect(savedSubscription.features.customDomain).toBe(false);
    });

    it('should create a Starter tier subscription', async () => {
      const subscription = new subscriptionModel({
        userId: '507f1f77bcf86cd799439012',
        plan: 'starter',
        status: 'active',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        autoRenew: true,
        features: {
          maxStorageGB: 50,
          maxVideos: 500,
          maxProducts: 1000,
          customDomain: false,
          advancedAnalytics: false,
          prioritySupport: false,
          whiteLabel: false,
          apiAccess: false,
          bulkImport: false,
        },
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
      });

      const savedSubscription = await subscription.save();
      expect(savedSubscription.plan).toBe('starter');
      expect(savedSubscription.features.maxStorageGB).toBe(50);
    });

    it('should create a Growth tier subscription', async () => {
      const subscription = new subscriptionModel({
        userId: '507f1f77bcf86cd799439013',
        plan: 'growth',
        status: 'active',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        autoRenew: true,
        features: {
          maxStorageGB: 150,
          maxVideos: 2000,
          maxProducts: 5000,
          customDomain: true,
          advancedAnalytics: true,
          prioritySupport: true,
          whiteLabel: false,
          apiAccess: true,
          bulkImport: true,
        },
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
      });

      const savedSubscription = await subscription.save();
      expect(savedSubscription.plan).toBe('growth');
      expect(savedSubscription.features.maxStorageGB).toBe(150);
      expect(savedSubscription.features.customDomain).toBe(true);
      expect(savedSubscription.features.bulkImport).toBe(true);
    });

    it('should create an Enterprise tier subscription', async () => {
      const subscription = new subscriptionModel({
        userId: '507f1f77bcf86cd799439014',
        plan: 'enterprise',
        status: 'active',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        autoRenew: true,
        features: {
          maxStorageGB: -1, // Unlimited
          maxVideos: -1, // Unlimited
          maxProducts: -1, // Unlimited
          customDomain: true,
          advancedAnalytics: true,
          prioritySupport: true,
          whiteLabel: true,
          apiAccess: true,
          bulkImport: true,
        },
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
      });

      const savedSubscription = await subscription.save();
      expect(savedSubscription.plan).toBe('enterprise');
      expect(savedSubscription.features.whiteLabel).toBe(true);
      expect(savedSubscription.features.maxStorageGB).toBe(-1);
    });
  });

  describe('Status Management', () => {
    it('should support all status values', async () => {
      const statuses: Array<'active' | 'cancelled' | 'expired' | 'suspended'> = [
        'active',
        'cancelled',
        'expired',
        'suspended',
      ];

      for (const status of statuses) {
        const subscription = new subscriptionModel({
          userId: `507f1f77bcf86cd79943901${statuses.indexOf(status)}`,
          plan: 'free',
          status,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          autoRenew: true,
          features: {
            maxStorageGB: 10,
            maxVideos: 50,
            maxProducts: 100,
            customDomain: false,
            advancedAnalytics: false,
            prioritySupport: false,
            whiteLabel: false,
            apiAccess: false,
            bulkImport: false,
          },
          usage: {
            storageUsedGB: 0,
            videoCount: 0,
            productCount: 0,
            monthlyViews: 0,
            bandwidthUsedGB: 0,
          },
        });

        const savedSubscription = await subscription.save();
        expect(savedSubscription.status).toBe(status);
      }
    });
  });

  describe('Period Dates', () => {
    it('should store currentPeriodStart and currentPeriodEnd', async () => {
      const now = new Date();
      const endDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      const subscription = new subscriptionModel({
        userId: '507f1f77bcf86cd799439015',
        plan: 'free',
        status: 'active',
        currentPeriodStart: now,
        currentPeriodEnd: endDate,
        autoRenew: true,
        features: {
          maxStorageGB: 10,
          maxVideos: 50,
          maxProducts: 100,
          customDomain: false,
          advancedAnalytics: false,
          prioritySupport: false,
          whiteLabel: false,
          apiAccess: false,
          bulkImport: false,
        },
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
      });

      const savedSubscription = await subscription.save();
      expect(savedSubscription.currentPeriodStart).toEqual(now);
      expect(savedSubscription.currentPeriodEnd).toEqual(endDate);
    });
  });

  describe('Feature Access Flags', () => {
    it('should track all feature access flags', async () => {
      const subscription = new subscriptionModel({
        userId: '507f1f77bcf86cd799439016',
        plan: 'growth',
        status: 'active',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        autoRenew: true,
        features: {
          maxStorageGB: 150,
          maxVideos: 2000,
          maxProducts: 5000,
          customDomain: true,
          advancedAnalytics: true,
          prioritySupport: true,
          whiteLabel: false,
          apiAccess: true,
          bulkImport: true,
        },
        usage: {
          storageUsedGB: 25.5,
          videoCount: 150,
          productCount: 500,
          monthlyViews: 10000,
          bandwidthUsedGB: 50.2,
        },
      });

      const savedSubscription = await subscription.save();

      // Verify all feature flags
      expect(savedSubscription.features.customDomain).toBe(true);
      expect(savedSubscription.features.advancedAnalytics).toBe(true);
      expect(savedSubscription.features.prioritySupport).toBe(true);
      expect(savedSubscription.features.whiteLabel).toBe(false);
      expect(savedSubscription.features.apiAccess).toBe(true);
      expect(savedSubscription.features.bulkImport).toBe(true);

      // Verify usage tracking
      expect(savedSubscription.usage.storageUsedGB).toBe(25.5);
      expect(savedSubscription.usage.videoCount).toBe(150);
      expect(savedSubscription.usage.productCount).toBe(500);
      expect(savedSubscription.usage.monthlyViews).toBe(10000);
      expect(savedSubscription.usage.bandwidthUsedGB).toBe(50.2);
    });
  });

  describe('Unique userId constraint', () => {
    it('should enforce unique userId', async () => {
      const userId = '507f1f77bcf86cd799439017';

      const subscription1 = new subscriptionModel({
        userId,
        plan: 'free',
        status: 'active',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        autoRenew: true,
        features: {
          maxStorageGB: 10,
          maxVideos: 50,
          maxProducts: 100,
          customDomain: false,
          advancedAnalytics: false,
          prioritySupport: false,
          whiteLabel: false,
          apiAccess: false,
          bulkImport: false,
        },
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
      });

      await subscription1.save();

      const subscription2 = new subscriptionModel({
        userId, // Same userId
        plan: 'starter',
        status: 'active',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        autoRenew: true,
        features: {
          maxStorageGB: 50,
          maxVideos: 500,
          maxProducts: 1000,
          customDomain: false,
          advancedAnalytics: false,
          prioritySupport: false,
          whiteLabel: false,
          apiAccess: false,
          bulkImport: false,
        },
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
      });

      await expect(subscription2.save()).rejects.toThrow();
    });
  });

  describe('Default values', () => {
    it('should set default values correctly', async () => {
      const subscription = new subscriptionModel({
        userId: '507f1f77bcf86cd799439018',
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        features: {
          maxStorageGB: 10,
          maxVideos: 50,
          maxProducts: 100,
          customDomain: false,
          advancedAnalytics: false,
          prioritySupport: false,
          whiteLabel: false,
          apiAccess: false,
          bulkImport: false,
        },
      });

      const savedSubscription = await subscription.save();

      // Check defaults
      expect(savedSubscription.plan).toBe('free');
      expect(savedSubscription.status).toBe('active');
      expect(savedSubscription.autoRenew).toBe(true);
      expect(savedSubscription.currentPeriodStart).toBeDefined();
      expect(savedSubscription.usage.storageUsedGB).toBe(0);
      expect(savedSubscription.usage.videoCount).toBe(0);
      expect(savedSubscription.usage.productCount).toBe(0);
      expect(savedSubscription.usage.monthlyViews).toBe(0);
      expect(savedSubscription.usage.bandwidthUsedGB).toBe(0);
    });
  });
});
