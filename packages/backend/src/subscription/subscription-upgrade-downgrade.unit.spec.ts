import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { SubscriptionService } from './subscription.service';
import { Subscription } from '../schemas/subscription.schema';
import { User } from '../schemas/user.schema';
import { Content } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';
import { SUBSCRIPTION_FEATURES, STORAGE_QUOTA_GB } from '@pasaj/shared';
import { Types } from 'mongoose';

/**
 * Unit tests for subscription upgrade/downgrade functionality
 * Requirements: 13.3, 13.4
 *
 * Tests verify:
 * - Requirement 13.3: Upgrades apply new features and quota immediately
 * - Requirement 13.4: Downgrades maintain existing content but prevent new uploads exceeding quota
 */
describe('SubscriptionService - Upgrade/Downgrade (Unit)', () => {
  let service: SubscriptionService;
  let subscriptionModel: any;
  let contentModel: any;
  let redisService: any;

  const mockUserId = new Types.ObjectId().toString();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionService,
        {
          provide: getModelToken(Subscription.name),
          useValue: {
            findOne: jest.fn(),
            create: jest.fn(),
            findByIdAndUpdate: jest.fn(),
          },
        },
        {
          provide: getModelToken(User.name),
          useValue: {
            findById: jest.fn(),
          },
        },
        {
          provide: getModelToken(Content.name),
          useValue: {
            find: jest.fn(),
          },
        },
        {
          provide: RedisService,
          useValue: {
            getJson: jest.fn(),
            setJson: jest.fn(),
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<SubscriptionService>(SubscriptionService);
    subscriptionModel = module.get(getModelToken(Subscription.name));
    contentModel = module.get(getModelToken(Content.name));
    redisService = module.get<RedisService>(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('upgradeTier - Requirement 13.3', () => {
    it('should upgrade from free to starter and apply new features immediately', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      const result = await service.upgradeTier(mockUserId, 'starter');

      // Verify plan was updated
      expect(result.plan).toBe('starter');

      // Verify features were updated immediately
      expect(result.features).toEqual(SUBSCRIPTION_FEATURES.starter);
      expect(result.features.maxStorageGB).toBe(50);
      expect(result.features.maxVideos).toBe(500);
      expect(result.features.maxProducts).toBe(1000);

      // Verify save was called
      expect(mockSubscription.save).toHaveBeenCalled();

      // Verify cache was invalidated
      expect(redisService.del).toHaveBeenCalled();
    });

    it('should upgrade from free to growth and enable advanced features immediately', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      const result = await service.upgradeTier(mockUserId, 'growth');

      // Verify plan was updated
      expect(result.plan).toBe('growth');

      // Verify advanced features are enabled immediately
      expect(result.features.customDomain).toBe(true);
      expect(result.features.advancedAnalytics).toBe(true);
      expect(result.features.bulkImport).toBe(true);
      expect(result.features.apiAccess).toBe(true);
      expect(result.features.prioritySupport).toBe(true);

      // Verify storage quota increased immediately
      expect(result.features.maxStorageGB).toBe(150);
    });

    it('should upgrade from starter to enterprise and get unlimited quota immediately', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'starter',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.starter,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      const result = await service.upgradeTier(mockUserId, 'enterprise');

      // Verify plan was updated
      expect(result.plan).toBe('enterprise');

      // Verify unlimited quota is applied immediately
      expect(result.features.maxStorageGB).toBe(-1); // Unlimited
      expect(result.features.maxVideos).toBe(-1); // Unlimited
      expect(result.features.maxProducts).toBe(-1); // Unlimited

      // Verify enterprise-only features are enabled
      expect(result.features.whiteLabel).toBe(true);
    });

    it('should apply new quota immediately after upgrade', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 8 * 1024 * 1024 * 1024; // 8GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      // Before upgrade: 8GB usage with 10GB quota (free tier)
      let quotaCheck = await service.enforceStorageQuota(mockUserId, 3 * 1024 * 1024 * 1024);
      expect(quotaCheck.allowed).toBe(false); // Would exceed 10GB

      // Upgrade to growth tier
      await service.upgradeTier(mockUserId, 'growth');

      // Update mock to reflect new plan
      mockSubscription.plan = 'growth';
      mockSubscription.features = SUBSCRIPTION_FEATURES.growth;

      // After upgrade: 8GB usage with 150GB quota (growth tier)
      quotaCheck = await service.enforceStorageQuota(mockUserId, 3 * 1024 * 1024 * 1024);
      expect(quotaCheck.allowed).toBe(true); // Now allowed with 150GB quota
      expect(quotaCheck.quota).toBe(150 * 1024 * 1024 * 1024);
    });
  });

  describe('downgradeTier - Requirement 13.4', () => {
    it('should downgrade from growth to free and maintain existing content', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 5 * 1024 * 1024 * 1024; // 5GB (within free tier limit)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.downgradeTier(mockUserId, 'free');

      // Verify plan was downgraded
      expect(result.plan).toBe('free');

      // Verify features were updated
      expect(result.features).toEqual(SUBSCRIPTION_FEATURES.free);

      // Verify save was called (content is maintained in database)
      expect(mockSubscription.save).toHaveBeenCalled();

      // Verify cache was invalidated
      expect(redisService.del).toHaveBeenCalled();
    });

    it('should downgrade and warn when existing content exceeds new quota', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 12 * 1024 * 1024 * 1024; // 12GB (exceeds free tier 10GB)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.downgradeTier(mockUserId, 'free');

      // Verify plan was downgraded
      expect(result.plan).toBe('free');

      // Verify features were updated to free tier
      expect(result.features.maxStorageGB).toBe(10);

      // Get storage stats to verify warning condition
      const stats = await service.getStorageStats(mockUserId);

      // Verify user exceeds new quota
      expect(stats.usedGB).toBeGreaterThan(10);
      expect(stats.quotaGB).toBe(10);
      expect(stats.percentageUsed).toBeGreaterThanOrEqual(100);
    });

    it('should prevent new uploads exceeding new quota after downgrade', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 12 * 1024 * 1024 * 1024; // 12GB (exceeds free tier 10GB)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      // Downgrade to free tier
      await service.downgradeTier(mockUserId, 'free');

      // Update mock to reflect new plan
      mockSubscription.plan = 'free';
      mockSubscription.features = SUBSCRIPTION_FEATURES.free;

      // Try to upload additional content
      const additionalSize = 1 * 1024 * 1024 * 1024; // 1GB
      const quotaCheck = await service.enforceStorageQuota(mockUserId, additionalSize);

      // Verify new upload is blocked
      expect(quotaCheck.allowed).toBe(false);
      expect(quotaCheck.message).toContain('Storage quota exceeded');
      expect(quotaCheck.quota).toBe(10 * 1024 * 1024 * 1024); // 10GB free tier quota
    });

    it('should downgrade from enterprise to growth and lose white label feature', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'enterprise',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.enterprise,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue('0'); // No content

      const result = await service.downgradeTier(mockUserId, 'growth');

      // Verify plan was downgraded
      expect(result.plan).toBe('growth');

      // Verify white label feature is removed
      expect(result.features.whiteLabel).toBe(false);

      // Verify other growth features are still available
      expect(result.features.customDomain).toBe(true);
      expect(result.features.advancedAnalytics).toBe(true);
      expect(result.features.bulkImport).toBe(true);

      // Verify storage is now limited
      expect(result.features.maxStorageGB).toBe(150);
    });

    it('should downgrade from starter to free and lose all premium features', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'starter',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.starter,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue('0'); // No content

      const result = await service.downgradeTier(mockUserId, 'free');

      // Verify plan was downgraded
      expect(result.plan).toBe('free');

      // Verify all premium features are removed
      expect(result.features.customDomain).toBe(false);
      expect(result.features.advancedAnalytics).toBe(false);
      expect(result.features.bulkImport).toBe(false);
      expect(result.features.apiAccess).toBe(false);
      expect(result.features.prioritySupport).toBe(false);
      expect(result.features.whiteLabel).toBe(false);

      // Verify storage quota is reduced
      expect(result.features.maxStorageGB).toBe(10);
    });

    it('should maintain existing content even when exceeding new quota', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'enterprise',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.enterprise,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      // User has 200GB of content (exceeds all lower tiers)
      const currentUsage = 200 * 1024 * 1024 * 1024;

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      // Downgrade to growth (150GB limit)
      await service.downgradeTier(mockUserId, 'growth');

      // Update mock
      mockSubscription.plan = 'growth';
      mockSubscription.features = SUBSCRIPTION_FEATURES.growth;

      // Verify storage stats show over quota but content is maintained
      const stats = await service.getStorageStats(mockUserId);
      expect(stats.usedGB).toBeGreaterThan(150);
      expect(stats.quotaGB).toBe(150);
      expect(stats.percentageUsed).toBeGreaterThanOrEqual(100);

      // Verify new uploads are blocked
      const quotaCheck = await service.enforceStorageQuota(mockUserId, 1024 * 1024); // 1MB
      expect(quotaCheck.allowed).toBe(false);
    });
  });

  describe('Storage quota enforcement after tier changes', () => {
    it('should allow uploads within new quota after upgrade', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 9 * 1024 * 1024 * 1024; // 9GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      // Before upgrade: Cannot upload 5GB (would exceed 10GB)
      let quotaCheck = await service.enforceStorageQuota(mockUserId, 5 * 1024 * 1024 * 1024);
      expect(quotaCheck.allowed).toBe(false);

      // Upgrade to starter (50GB quota)
      await service.upgradeTier(mockUserId, 'starter');
      mockSubscription.plan = 'starter';
      mockSubscription.features = SUBSCRIPTION_FEATURES.starter;

      // After upgrade: Can upload 5GB (within 50GB)
      quotaCheck = await service.enforceStorageQuota(mockUserId, 5 * 1024 * 1024 * 1024);
      expect(quotaCheck.allowed).toBe(true);
    });

    it('should block uploads exceeding new quota after downgrade', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'starter',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.starter,
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 9 * 1024 * 1024 * 1024; // 9GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      // Before downgrade: Can upload 5GB (within 50GB)
      let quotaCheck = await service.enforceStorageQuota(mockUserId, 5 * 1024 * 1024 * 1024);
      expect(quotaCheck.allowed).toBe(true);

      // Downgrade to free (10GB quota)
      await service.downgradeTier(mockUserId, 'free');
      mockSubscription.plan = 'free';
      mockSubscription.features = SUBSCRIPTION_FEATURES.free;

      // After downgrade: Cannot upload 5GB (would exceed 10GB)
      quotaCheck = await service.enforceStorageQuota(mockUserId, 5 * 1024 * 1024 * 1024);
      expect(quotaCheck.allowed).toBe(false);
    });
  });
});
