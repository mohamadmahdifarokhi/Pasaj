import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { FeatureAccessGuard, RequiresFeature } from './feature-access.guard';
import { StorageQuotaGuard } from './storage-quota.guard';
import { SubscriptionService } from '../subscription.service';
import { Subscription } from '../../schemas/subscription.schema';
import { User } from '../../schemas/user.schema';
import { Content } from '../../schemas/content.schema';
import { RedisService } from '../../redis/redis.service';
import { SUBSCRIPTION_FEATURES } from '@pasaj/shared';
import { Types } from 'mongoose';

/**
 * Integration tests for subscription guards
 * Requirements: 13.2, 13.3, 13.4
 *
 * Tests verify that guards correctly enforce:
 * - Storage quota limits before upload operations
 * - Feature access based on subscription tier
 * - Immediate application of new limits on tier changes
 */
describe('Subscription Guards - Integration', () => {
  let featureAccessGuard: FeatureAccessGuard;
  let storageQuotaGuard: StorageQuotaGuard;
  let subscriptionService: SubscriptionService;
  let reflector: Reflector;
  let subscriptionModel: any;
  let redisService: any;

  beforeEach(async () => {
    // Mock models
    subscriptionModel = {
      findOne: jest.fn(),
    };

    const userModel = {
      findById: jest.fn(),
    };

    const contentModel = {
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
        FeatureAccessGuard,
        StorageQuotaGuard,
        SubscriptionService,
        Reflector,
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

    featureAccessGuard = module.get<FeatureAccessGuard>(FeatureAccessGuard);
    storageQuotaGuard = module.get<StorageQuotaGuard>(StorageQuotaGuard);
    subscriptionService = module.get<SubscriptionService>(SubscriptionService);
    reflector = module.get<Reflector>(Reflector);
  });

  describe('FeatureAccessGuard', () => {
    it('should allow access when no feature requirement is set', async () => {
      const mockContext = createMockExecutionContext('user123', {});

      // Mock reflector to return no required feature
      jest.spyOn(reflector, 'get').mockReturnValue(undefined);

      const result = await featureAccessGuard.canActivate(mockContext);

      expect(result).toBe(true);
    });

    it('should allow access when user has required feature (Growth tier with customDomain)', async () => {
      const userId = new Types.ObjectId().toString();
      const mockContext = createMockExecutionContext(userId, {});

      // Mock reflector to require customDomain feature
      jest.spyOn(reflector, 'get').mockReturnValue('customDomain');

      // Mock subscription with Growth tier (has customDomain)
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      const result = await featureAccessGuard.canActivate(mockContext);

      expect(result).toBe(true);
    });

    it('should deny access when user lacks required feature (Free tier without customDomain)', async () => {
      const userId = new Types.ObjectId().toString();
      const mockContext = createMockExecutionContext(userId, {});

      // Mock reflector to require customDomain feature
      jest.spyOn(reflector, 'get').mockReturnValue('customDomain');

      // Mock subscription with Free tier (no customDomain)
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      await expect(featureAccessGuard.canActivate(mockContext)).rejects.toThrow(ForbiddenException);
    });

    it('should deny access when user is not authenticated', async () => {
      const mockContext = createMockExecutionContext(null, {});

      // Mock reflector to require a feature
      jest.spyOn(reflector, 'get').mockReturnValue('bulkImport');

      await expect(featureAccessGuard.canActivate(mockContext)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('StorageQuotaGuard', () => {
    it('should allow upload when within quota (Free tier, 5GB used, uploading 3GB)', async () => {
      const userId = new Types.ObjectId().toString();
      const fileSize = 3 * 1024 * 1024 * 1024; // 3GB
      const mockContext = createMockExecutionContext(userId, { fileSize });

      // Mock subscription with Free tier
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      // Current usage: 5GB
      const currentUsage = 5 * 1024 * 1024 * 1024;

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await storageQuotaGuard.canActivate(mockContext);

      expect(result).toBe(true);
    });

    it('should block upload when exceeding quota (Free tier, 8GB used, uploading 3GB)', async () => {
      const userId = new Types.ObjectId().toString();
      const fileSize = 3 * 1024 * 1024 * 1024; // 3GB
      const mockContext = createMockExecutionContext(userId, { fileSize });

      // Mock subscription with Free tier
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      // Current usage: 8GB (would exceed 10GB limit)
      const currentUsage = 8 * 1024 * 1024 * 1024;

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      await expect(storageQuotaGuard.canActivate(mockContext)).rejects.toThrow(ForbiddenException);
    });

    it('should allow upload for Enterprise tier regardless of size', async () => {
      const userId = new Types.ObjectId().toString();
      const fileSize = 100 * 1024 * 1024 * 1024; // 100GB
      const mockContext = createMockExecutionContext(userId, { fileSize });

      // Mock subscription with Enterprise tier (unlimited)
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'enterprise',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.enterprise,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      // Current usage: 500GB (still allowed - unlimited)
      const currentUsage = 500 * 1024 * 1024 * 1024;

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await storageQuotaGuard.canActivate(mockContext);

      expect(result).toBe(true);
    });

    it('should handle batch uploads by summing file sizes', async () => {
      const userId = new Types.ObjectId().toString();
      const files = [
        { fileSize: 1 * 1024 * 1024 * 1024 }, // 1GB
        { fileSize: 2 * 1024 * 1024 * 1024 }, // 2GB
        { fileSize: 1.5 * 1024 * 1024 * 1024 }, // 1.5GB
      ];
      const mockContext = createMockExecutionContext(userId, { files });

      // Mock subscription with Free tier
      const mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
      };

      // Current usage: 5GB, batch total: 4.5GB, total: 9.5GB (within 10GB limit)
      const currentUsage = 5 * 1024 * 1024 * 1024;

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await storageQuotaGuard.canActivate(mockContext);

      expect(result).toBe(true);
    });

    it('should allow request to proceed when no file size is specified', async () => {
      const userId = new Types.ObjectId().toString();
      const mockContext = createMockExecutionContext(userId, {});

      const result = await storageQuotaGuard.canActivate(mockContext);

      expect(result).toBe(true);
    });

    it('should deny access when user is not authenticated', async () => {
      const mockContext = createMockExecutionContext(null, { fileSize: 1024 });

      await expect(storageQuotaGuard.canActivate(mockContext)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Tier Change Scenarios', () => {
    it('should immediately allow larger uploads after upgrade (Free to Growth)', async () => {
      const userId = new Types.ObjectId().toString();
      const fileSize = 20 * 1024 * 1024 * 1024; // 20GB
      const mockContext = createMockExecutionContext(userId, { fileSize });

      // Start with Free tier
      let mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
        save: jest.fn().mockImplementation(function() { return Promise.resolve(this); }),
      };

      // Current usage: 5GB
      const currentUsage = 5 * 1024 * 1024 * 1024;

      subscriptionModel.findOne.mockResolvedValue(mockSubscription);
      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      // Should be blocked on Free tier (5GB + 20GB = 25GB > 10GB)
      await expect(storageQuotaGuard.canActivate(mockContext)).rejects.toThrow(ForbiddenException);

      // Upgrade to Growth tier
      await subscriptionService.upgradeTier(userId, 'growth');

      // Update mock to reflect Growth tier
      mockSubscription = {
        ...mockSubscription,
        plan: 'growth',
        features: SUBSCRIPTION_FEATURES.growth,
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      // Should now be allowed (5GB + 20GB = 25GB < 150GB)
      const result = await storageQuotaGuard.canActivate(mockContext);
      expect(result).toBe(true);
    });

    it('should immediately block uploads exceeding new quota after downgrade (Growth to Free)', async () => {
      const userId = new Types.ObjectId().toString();
      const fileSize = 1 * 1024 * 1024 * 1024; // 1GB
      const mockContext = createMockExecutionContext(userId, { fileSize });

      // Start with Growth tier
      let mockSubscription = {
        userId: new Types.ObjectId(userId),
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
        usage: { storageUsedGB: 0, videoCount: 0, productCount: 0, monthlyViews: 0, bandwidthUsedGB: 0 },
        toObject: jest.fn().mockReturnThis(),
        save: jest.fn().mockImplementation(function() { return Promise.resolve(this); }),
      };

      // Current usage: 12GB (exceeds Free tier limit)
      const currentUsage = 12 * 1024 * 1024 * 1024;

      subscriptionModel.findOne.mockResolvedValue(mockSubscription);
      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      // Should be allowed on Growth tier
      const resultBefore = await storageQuotaGuard.canActivate(mockContext);
      expect(resultBefore).toBe(true);

      // Downgrade to Free tier
      await subscriptionService.downgradeTier(userId, 'free');

      // Update mock to reflect Free tier
      mockSubscription = {
        ...mockSubscription,
        plan: 'free',
        features: SUBSCRIPTION_FEATURES.free,
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      // Should now be blocked (12GB + 1GB = 13GB > 10GB)
      // Existing content is maintained, but new uploads are blocked
      await expect(storageQuotaGuard.canActivate(mockContext)).rejects.toThrow(ForbiddenException);
    });
  });
});

/**
 * Helper function to create mock execution context
 */
function createMockExecutionContext(userId: string | null, body: any): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        user: userId ? { userId, id: userId } : null,
        body,
      }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as any;
}
