import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SubscriptionController } from './subscription.controller';
import { SubscriptionService } from './subscription.service';
import { SUBSCRIPTION_FEATURES } from '@pasaj/shared';

/**
 * Unit tests for SubscriptionController
 * Requirements: 13.3, 13.4
 */
describe('SubscriptionController', () => {
  let controller: SubscriptionController;
  let service: SubscriptionService;

  const mockUserId = 'user123';
  const mockRequest = {
    user: {
      userId: mockUserId,
      username: 'testuser',
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubscriptionController],
      providers: [
        {
          provide: SubscriptionService,
          useValue: {
            getSubscription: jest.fn(),
            upgradeTier: jest.fn(),
            downgradeTier: jest.fn(),
            getStorageStats: jest.fn(),
            isNearQuota: jest.fn(),
            getOverageInfo: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<SubscriptionController>(SubscriptionController);
    service = module.get<SubscriptionService>(SubscriptionService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/subscription/upgrade', () => {
    it('should successfully upgrade from free to starter', async () => {
      const mockCurrentSubscription = {
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
      };

      const mockUpgradedSubscription = {
        plan: 'starter',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.starter,
      };

      jest.spyOn(service, 'getSubscription').mockResolvedValue(mockCurrentSubscription as any);
      jest.spyOn(service, 'upgradeTier').mockResolvedValue(mockUpgradedSubscription as any);

      const result = await controller.upgradeTier(mockRequest as any, 'starter');

      expect(result.success).toBe(true);
      expect(result.plan).toBe('starter');
      expect(result.features).toEqual(SUBSCRIPTION_FEATURES.starter);
      expect(result.message).toContain('upgraded');
      expect(result.message).toContain('immediately');
      expect(service.upgradeTier).toHaveBeenCalledWith(mockUserId, 'starter');
    });

    it('should throw BadRequestException if plan parameter is missing', async () => {
      await expect(controller.upgradeTier(mockRequest as any, undefined as any)).rejects.toThrow(
        BadRequestException
      );
      await expect(controller.upgradeTier(mockRequest as any, undefined as any)).rejects.toThrow(
        'Plan parameter is required'
      );
    });

    it('should throw BadRequestException for invalid plan', async () => {
      await expect(controller.upgradeTier(mockRequest as any, 'invalid' as any)).rejects.toThrow(
        BadRequestException
      );
      await expect(controller.upgradeTier(mockRequest as any, 'invalid' as any)).rejects.toThrow(
        'Invalid plan'
      );
    });

    it('should throw BadRequestException when trying to upgrade to same tier', async () => {
      const mockCurrentSubscription = {
        plan: 'starter',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.starter,
      };

      jest.spyOn(service, 'getSubscription').mockResolvedValue(mockCurrentSubscription as any);

      await expect(controller.upgradeTier(mockRequest as any, 'starter')).rejects.toThrow(
        BadRequestException
      );
      await expect(controller.upgradeTier(mockRequest as any, 'starter')).rejects.toThrow(
        'Cannot upgrade to starter'
      );
    });

    it('should throw BadRequestException when trying to upgrade to lower tier', async () => {
      const mockCurrentSubscription = {
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
      };

      jest.spyOn(service, 'getSubscription').mockResolvedValue(mockCurrentSubscription as any);

      await expect(controller.upgradeTier(mockRequest as any, 'starter')).rejects.toThrow(
        BadRequestException
      );
      await expect(controller.upgradeTier(mockRequest as any, 'starter')).rejects.toThrow(
        'equal or higher'
      );
    });
  });

  describe('POST /api/subscription/downgrade', () => {
    it('should successfully downgrade from growth to free', async () => {
      const mockCurrentSubscription = {
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
      };

      const mockDowngradedSubscription = {
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
      };

      const mockStorageStats = {
        usedBytes: 5 * 1024 * 1024 * 1024, // 5GB
        quotaBytes: 10 * 1024 * 1024 * 1024, // 10GB
        usedGB: 5,
        quotaGB: 10,
        percentageUsed: 50,
        isUnlimited: false,
        remainingBytes: 5 * 1024 * 1024 * 1024,
        remainingGB: 5,
      };

      jest.spyOn(service, 'getSubscription').mockResolvedValue(mockCurrentSubscription as any);
      jest.spyOn(service, 'downgradeTier').mockResolvedValue(mockDowngradedSubscription as any);
      jest.spyOn(service, 'getStorageStats').mockResolvedValue(mockStorageStats);

      const result = await controller.downgradeTier(mockRequest as any, 'free');

      expect(result.success).toBe(true);
      expect(result.plan).toBe('free');
      expect(result.features).toEqual(SUBSCRIPTION_FEATURES.free);
      expect(result.exceedsQuota).toBe(false);
      expect(service.downgradeTier).toHaveBeenCalledWith(mockUserId, 'free');
    });

    it('should warn when downgrading with content exceeding new quota', async () => {
      const mockCurrentSubscription = {
        plan: 'growth',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.growth,
      };

      const mockDowngradedSubscription = {
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
      };

      const mockStorageStats = {
        usedBytes: 12 * 1024 * 1024 * 1024, // 12GB (exceeds 10GB free tier)
        quotaBytes: 10 * 1024 * 1024 * 1024, // 10GB
        usedGB: 12,
        quotaGB: 10,
        percentageUsed: 120,
        isUnlimited: false,
        remainingBytes: -2 * 1024 * 1024 * 1024,
        remainingGB: -2,
      };

      jest.spyOn(service, 'getSubscription').mockResolvedValue(mockCurrentSubscription as any);
      jest.spyOn(service, 'downgradeTier').mockResolvedValue(mockDowngradedSubscription as any);
      jest.spyOn(service, 'getStorageStats').mockResolvedValue(mockStorageStats);

      const result = await controller.downgradeTier(mockRequest as any, 'free');

      expect(result.success).toBe(true);
      expect(result.plan).toBe('free');
      expect(result.exceedsQuota).toBe(true);
      expect(result.message).toContain('existing content is maintained');
      expect(result.message).toContain('cannot upload new content');
      expect(result.storageStats).toBeDefined();
      expect(result.storageStats?.usedGB).toBe(12);
    });

    it('should throw BadRequestException if plan parameter is missing', async () => {
      await expect(controller.downgradeTier(mockRequest as any, undefined as any)).rejects.toThrow(
        BadRequestException
      );
      await expect(controller.downgradeTier(mockRequest as any, undefined as any)).rejects.toThrow(
        'Plan parameter is required'
      );
    });

    it('should throw BadRequestException for invalid plan', async () => {
      await expect(controller.downgradeTier(mockRequest as any, 'premium' as any)).rejects.toThrow(
        BadRequestException
      );
      await expect(controller.downgradeTier(mockRequest as any, 'premium' as any)).rejects.toThrow(
        'Invalid plan'
      );
    });

    it('should throw BadRequestException when trying to downgrade to same tier', async () => {
      const mockCurrentSubscription = {
        plan: 'starter',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.starter,
      };

      jest.spyOn(service, 'getSubscription').mockResolvedValue(mockCurrentSubscription as any);

      await expect(controller.downgradeTier(mockRequest as any, 'starter')).rejects.toThrow(
        BadRequestException
      );
      await expect(controller.downgradeTier(mockRequest as any, 'starter')).rejects.toThrow(
        'Cannot downgrade to starter'
      );
    });

    it('should throw BadRequestException when trying to downgrade to higher tier', async () => {
      const mockCurrentSubscription = {
        plan: 'free',
        status: 'active',
        features: SUBSCRIPTION_FEATURES.free,
      };

      jest.spyOn(service, 'getSubscription').mockResolvedValue(mockCurrentSubscription as any);

      await expect(controller.downgradeTier(mockRequest as any, 'growth')).rejects.toThrow(
        BadRequestException
      );
      await expect(controller.downgradeTier(mockRequest as any, 'growth')).rejects.toThrow(
        'equal or lower'
      );
    });
  });

  describe('GET /api/subscription', () => {
    it('should return current subscription details', async () => {
      const mockSubscription = {
        plan: 'growth',
        status: 'active',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(),
        autoRenew: true,
        features: SUBSCRIPTION_FEATURES.growth,
      };

      jest.spyOn(service, 'getSubscription').mockResolvedValue(mockSubscription as any);

      const result = await controller.getSubscription(mockRequest as any);

      expect(result.plan).toBe('growth');
      expect(result.status).toBe('active');
      expect(result.features).toEqual(SUBSCRIPTION_FEATURES.growth);
    });
  });

  describe('GET /api/subscription/storage', () => {
    it('should return storage statistics', async () => {
      const mockStats = {
        usedBytes: 5 * 1024 * 1024 * 1024,
        quotaBytes: 10 * 1024 * 1024 * 1024,
        usedGB: 5,
        quotaGB: 10,
        percentageUsed: 50,
        isUnlimited: false,
        remainingBytes: 5 * 1024 * 1024 * 1024,
        remainingGB: 5,
      };

      jest.spyOn(service, 'getStorageStats').mockResolvedValue(mockStats);

      const result = await controller.getStorageStats(mockRequest as any);

      expect(result.usedGB).toBe(5);
      expect(result.quotaGB).toBe(10);
      expect(result.percentageUsed).toBe(50);
    });
  });

  describe('GET /api/subscription/storage/warning', () => {
    it('should return quota warning status', async () => {
      const mockWarning = {
        isNearQuota: true,
        percentageUsed: 85,
        threshold: 80,
      };

      jest.spyOn(service, 'isNearQuota').mockResolvedValue(mockWarning);

      const result = await controller.checkStorageWarning(mockRequest as any);

      expect(result.isNearQuota).toBe(true);
      expect(result.percentageUsed).toBe(85);
    });
  });

  describe('GET /api/subscription/storage/overage', () => {
    it('should return overage information when quota exceeded', async () => {
      const mockOverageInfo = {
        hasOverage: true,
        overageGB: 3,
        charges: 180000, // 3GB × 60,000 IRR/GB
        usedGB: 13,
        quotaGB: 10,
        plan: 'free',
        isUnlimited: false,
        ratePerGB: 60000,
      };

      jest.spyOn(service, 'getOverageInfo').mockResolvedValue(mockOverageInfo);

      const result = await controller.getOverageInfo(mockRequest as any);

      expect(result.hasOverage).toBe(true);
      expect(result.overageGB).toBe(3);
      expect(result.charges).toBe(180000);
      expect(result.usedGB).toBe(13);
      expect(result.quotaGB).toBe(10);
      expect(result.ratePerGB).toBe(60000);
      expect(service.getOverageInfo).toHaveBeenCalledWith(mockUserId);
    });

    it('should return no overage when within quota', async () => {
      const mockOverageInfo = {
        hasOverage: false,
        overageGB: 0,
        charges: 0,
        usedGB: 7,
        quotaGB: 10,
        plan: 'free',
        isUnlimited: false,
        ratePerGB: 60000,
      };

      jest.spyOn(service, 'getOverageInfo').mockResolvedValue(mockOverageInfo);

      const result = await controller.getOverageInfo(mockRequest as any);

      expect(result.hasOverage).toBe(false);
      expect(result.overageGB).toBe(0);
      expect(result.charges).toBe(0);
    });

    it('should return no overage for unlimited enterprise tier', async () => {
      const mockOverageInfo = {
        hasOverage: false,
        overageGB: 0,
        charges: 0,
        usedGB: 500,
        quotaGB: -1,
        plan: 'enterprise',
        isUnlimited: true,
        ratePerGB: 60000,
      };

      jest.spyOn(service, 'getOverageInfo').mockResolvedValue(mockOverageInfo);

      const result = await controller.getOverageInfo(mockRequest as any);

      expect(result.hasOverage).toBe(false);
      expect(result.isUnlimited).toBe(true);
    });
  });
});
