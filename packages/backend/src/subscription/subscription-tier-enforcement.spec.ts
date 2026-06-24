import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { SubscriptionService } from './subscription.service';
import { Subscription } from '../schemas/subscription.schema';
import { User } from '../schemas/user.schema';
import { Content } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';
import { STORAGE_QUOTA_GB, SubscriptionTier, SUBSCRIPTION_FEATURES } from '@pasaj/shared';
import { Types } from 'mongoose';

/**
 * Test suite for subscription tier enforcement
 * Requirements: 13.2, 13.3, 13.4
 *
 * Tests verify:
 * - Storage quota enforcement for each tier (Free: 10GB, Starter: 50GB, Growth: 150GB, Enterprise: Unlimited)
 * - Immediate application of new features and quota on upgrade (Req 13.3)
 * - Existing content maintained but new uploads blocked on downgrade (Req 13.4)
 */
describe('SubscriptionService - Tier Enforcement', () => {
  let service: SubscriptionService;
  let subscriptionModel: any;
  let userModel: any;
  let contentModel: any;
  let redisService: any;

  beforeEach(async () => {
    // Mock models
    subscriptionModel = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };

    userModel = {
      findById: jest.fn(),
    };

    contentModel = {
      find: jest.fn(),
    };

    redisService = {
      getJson: jest.fn(),
      setJson: jest.fn(),
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionService,
        {
          provide: getModelToken(Subscription.name),
          useValue: subscriptionModel,
        },
        {
          provide: getModelToken(User.name),
          useValue: userModel,
        },
        {
          provide: getModelToken(Content.name),
          useValue: contentModel,
        },
        {
          provide: RedisService,
          useValue: redisService,
        },
      ],
    }).compile();

    service = module.get<SubscriptionService>(SubscriptionService);
  });

  describe('Storage Quota Enforcement (Req 13.2)', () => {
    it('should enforce 10GB quota for Free tier', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      // Current usage: 8GB, trying to upload 3GB (would exceed 10GB)
      const currentUsage = 8 * 1024 * 1024 * 1024;
      const additionalSize = 3 * 1024 * 1024 * 1024;

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(userId, additionalSize);

      expect(result.allowed).toBe(false);
      expect(result.quota).toBe(STORAGE_QUOTA_GB.FREE * 1024 * 1024 * 1024);
      expect(result.message).toContain('Storage quota exceeded');
    });

    it('should allow upload within Free tier quota', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      // Current usage: 5GB, trying to upload 3GB (total 8GB, within 10GB limit)
      const currentUsage = 5 * 1024 * 1024 * 1024;
      const additionalSize = 3 * 1024 * 1024 * 1024;

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(userId, additionalSize);

      expect(result.allowed).toBe(true);
      expect(result.quota).toBe(STORAGE_QUOTA_GB.FREE * 1024 * 1024 * 1024);
      expect(result.newUsage).toBe(currentUsage + additionalSize);
    });

    it('should enforce 50GB quota for Starter tier', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'starter',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.starter,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      // Current usage: 40GB, trying to upload 5GB (total 45GB, within 50GB limit)
      const currentUsage = 40 * 1024 * 1024 * 1024;
      const additionalSize = 5 * 1024 * 1024 * 1024;

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(userId, additionalSize);

      expect(result.allowed).toBe(true);
      expect(result.quota).toBe(STORAGE_QUOTA_GB.STARTER * 1024 * 1024 * 1024);
    });

    it('should enforce 150GB quota for Growth tier', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      // Current usage: 100GB, trying to upload 40GB (total 140GB, within 150GB limit)
      const currentUsage = 100 * 1024 * 1024 * 1024;
      const additionalSize = 40 * 1024 * 1024 * 1024;

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(userId, additionalSize);

      expect(result.allowed).toBe(true);
      expect(result.quota).toBe(STORAGE_QUOTA_GB.GROWTH * 1024 * 1024 * 1024);
    });

    it('should allow unlimited storage for Enterprise tier', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'enterprise',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.enterprise,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      // Current usage: 500GB, trying to upload 100GB (should be allowed - unlimited)
      const currentUsage = 500 * 1024 * 1024 * 1024;
      const additionalSize = 100 * 1024 * 1024 * 1024;

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(userId, additionalSize);

      expect(result.allowed).toBe(true);
      expect(result.quota).toBe(-1); // Unlimited
    });
  });

  describe('Upgrade Tier - Immediate Application (Req 13.3)', () => {
    it('should apply new quota immediately when upgrading from Free to Growth', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        save: jest.fn().mockImplementation(function() { return Promise.resolve(this); }),
        toObject: jest.fn().mockReturnThis(),
      };

      subscriptionModel.findOne.mockResolvedValue(mockSubscription);
      redisService.getJson.mockResolvedValue(mockSubscription);

      // Upgrade to Growth tier
      const upgraded = await service.upgradeTier(userId, 'growth');

      expect(upgraded.plan).toBe('growth');
      expect(upgraded.features).toEqual(SUBSCRIPTION_FEATURES.growth);
      expect(upgraded.features.maxStorageGB).toBe(150);
      expect(upgraded.features.bulkImport).toBe(true);
      expect(upgraded.features.customDomain).toBe(true);
      expect(mockSubscription.save).toHaveBeenCalled();
      expect(redisService.del).toHaveBeenCalled(); // Cache invalidated
    });

    it('should enable new features immediately on upgrade', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'starter',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.starter,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        save: jest.fn().mockImplementation(function() { return Promise.resolve(this); }),
        toObject: jest.fn().mockReturnThis(),
      };

      subscriptionModel.findOne.mockResolvedValue(mockSubscription);
      redisService.getJson.mockResolvedValue(mockSubscription);

      // Before upgrade - no custom domain
      expect(mockSubscription.features.customDomain).toBe(false);

      // Upgrade to Growth tier
      const upgraded = await service.upgradeTier(userId, 'growth');

      // After upgrade - custom domain enabled
      expect(upgraded.features.customDomain).toBe(true);
      expect(upgraded.features.advancedAnalytics).toBe(true);
      expect(upgraded.features.apiAccess).toBe(true);
    });
  });

  describe('Downgrade Tier - Maintain Content, Block New Uploads (Req 13.4)', () => {
    it('should maintain existing content when downgrading from Growth to Free', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        save: jest.fn().mockImplementation(function() { return Promise.resolve(this); }),
        toObject: jest.fn().mockReturnThis(),
      };

      // User has 30GB of content (exceeds Free tier 10GB limit)
      const currentUsage = 30 * 1024 * 1024 * 1024;

      subscriptionModel.findOne.mockResolvedValue(mockSubscription);
      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      // Downgrade to Free tier
      const downgraded = await service.downgradeTier(userId, 'free');

      expect(downgraded.plan).toBe('free');
      expect(downgraded.features.maxStorageGB).toBe(10);

      // Verify that new uploads are blocked
      const quotaCheck = await service.enforceStorageQuota(userId, 1024 * 1024); // Try to upload 1MB

      expect(quotaCheck.allowed).toBe(false);
      expect(quotaCheck.message).toContain('Storage quota exceeded');
    });

    it('should block new uploads exceeding new quota after downgrade', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        save: jest.fn().mockImplementation(function() { return Promise.resolve(this); }),
        toObject: jest.fn().mockReturnThis(),
      };

      // User has 12GB of content (exceeds Free tier 10GB limit after downgrade)
      const currentUsage = 12 * 1024 * 1024 * 1024;
      const additionalSize = 1 * 1024 * 1024 * 1024; // Try to upload 1GB more

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(userId, additionalSize);

      expect(result.allowed).toBe(false);
      expect(result.currentUsage).toBe(currentUsage);
      expect(result.quota).toBe(STORAGE_QUOTA_GB.FREE * 1024 * 1024 * 1024);
      expect(result.message).toContain('Storage quota exceeded');
    });

    it('should allow uploads within new quota after downgrade', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        save: jest.fn().mockImplementation(function() { return Promise.resolve(this); }),
        toObject: jest.fn().mockReturnThis(),
      };

      // User has 8GB of content (within Free tier 10GB limit)
      const currentUsage = 8 * 1024 * 1024 * 1024;
      const additionalSize = 1 * 1024 * 1024 * 1024; // Try to upload 1GB (total 9GB, within limit)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(userId, additionalSize);

      expect(result.allowed).toBe(true);
      expect(result.newUsage).toBe(currentUsage + additionalSize);
      expect(result.quota).toBe(STORAGE_QUOTA_GB.FREE * 1024 * 1024 * 1024);
    });
  });

  describe('Feature Access Control', () => {
    it('should grant access to bulk import for Growth tier', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      const hasAccess = await service.checkFeatureAccess(userId, 'bulkImport');

      expect(hasAccess).toBe(true);
    });

    it('should deny access to bulk import for Free tier', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      const hasAccess = await service.checkFeatureAccess(userId, 'bulkImport');

      expect(hasAccess).toBe(false);
    });

    it('should grant access to custom domain for Growth tier', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      const hasAccess = await service.checkFeatureAccess(userId, 'customDomain');

      expect(hasAccess).toBe(true);
    });

    it('should deny access to custom domain for Starter tier', async () => {
      const userId = new Types.ObjectId().toString();
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'starter',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.starter,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      const hasAccess = await service.checkFeatureAccess(userId, 'customDomain');

      expect(hasAccess).toBe(false);
    });
  });
});
