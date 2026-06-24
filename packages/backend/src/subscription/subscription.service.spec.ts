import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ForbiddenException } from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { Subscription } from '../schemas/subscription.schema';
import { User } from '../schemas/user.schema';
import { Content } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';
import { STORAGE_QUOTA_GB } from '@pasaj/shared';
import { Types } from 'mongoose';

describe('SubscriptionService', () => {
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

  describe('getSubscription', () => {
    it('should return subscription from cache if available', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      const result = await service.getSubscription(mockUserId);

      expect(result).toEqual(mockSubscription);
      expect(redisService.getJson).toHaveBeenCalled();
      expect(subscriptionModel.findOne).not.toHaveBeenCalled();
    });

    it('should fetch from database if not in cache', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'growth',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(null);
      subscriptionModel.findOne.mockResolvedValue(mockSubscription);

      const result = await service.getSubscription(mockUserId);

      expect(result).toEqual(mockSubscription);
      expect(subscriptionModel.findOne).toHaveBeenCalledWith({
        userId: expect.any(Types.ObjectId),
      });
      expect(redisService.setJson).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if subscription not found', async () => {
      redisService.getJson.mockResolvedValue(null);
      subscriptionModel.findOne.mockResolvedValue(null);

      await expect(service.getSubscription(mockUserId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('enforceStorageQuota', () => {
    it('should allow upload within free tier quota (10GB)', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 5 * 1024 * 1024 * 1024; // 5GB
      const additionalSize = 3 * 1024 * 1024 * 1024; // 3GB
      const quota = STORAGE_QUOTA_GB.FREE * 1024 * 1024 * 1024; // 10GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(mockUserId, additionalSize);

      expect(result.allowed).toBe(true);
      expect(result.currentUsage).toBe(currentUsage);
      expect(result.quota).toBe(quota);
      expect(result.newUsage).toBe(currentUsage + additionalSize);
    });

    it('should block upload exceeding free tier quota (10GB)', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 8 * 1024 * 1024 * 1024; // 8GB
      const additionalSize = 3 * 1024 * 1024 * 1024; // 3GB (would exceed 10GB)
      const quota = STORAGE_QUOTA_GB.FREE * 1024 * 1024 * 1024; // 10GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(mockUserId, additionalSize);

      expect(result.allowed).toBe(false);
      expect(result.currentUsage).toBe(currentUsage);
      expect(result.quota).toBe(quota);
      expect(result.newUsage).toBe(currentUsage + additionalSize);
      expect(result.message).toContain('Storage quota exceeded');
    });

    it('should allow upload within starter tier quota (50GB)', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'starter',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 40 * 1024 * 1024 * 1024; // 40GB
      const additionalSize = 5 * 1024 * 1024 * 1024; // 5GB
      const quota = STORAGE_QUOTA_GB.STARTER * 1024 * 1024 * 1024; // 50GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(mockUserId, additionalSize);

      expect(result.allowed).toBe(true);
      expect(result.quota).toBe(quota);
    });

    it('should allow upload within growth tier quota (150GB)', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'growth',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 100 * 1024 * 1024 * 1024; // 100GB
      const additionalSize = 40 * 1024 * 1024 * 1024; // 40GB
      const quota = STORAGE_QUOTA_GB.GROWTH * 1024 * 1024 * 1024; // 150GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(mockUserId, additionalSize);

      expect(result.allowed).toBe(true);
      expect(result.quota).toBe(quota);
    });

    it('should allow unlimited uploads for enterprise tier', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'enterprise',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 500 * 1024 * 1024 * 1024; // 500GB
      const additionalSize = 100 * 1024 * 1024 * 1024; // 100GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.enforceStorageQuota(mockUserId, additionalSize);

      expect(result.allowed).toBe(true);
      expect(result.quota).toBe(-1); // Unlimited
    });
  });

  describe('upgradeTier', () => {
    it('should upgrade from free to growth and apply new quota immediately', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      redisService.getJson.mockResolvedValue(mockSubscription);

      const result = await service.upgradeTier(mockUserId, 'growth');

      expect(result.plan).toBe('growth');
      expect(mockSubscription.save).toHaveBeenCalled();
      expect(redisService.del).toHaveBeenCalled();
    });
  });

  describe('downgradeTier', () => {
    it('should downgrade from growth to free and maintain existing content', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'growth',
        status: 'active',
        features: {},
        save: jest.fn().mockResolvedValue(true),
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 12 * 1024 * 1024 * 1024; // 12GB (exceeds free tier 10GB)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.downgradeTier(mockUserId, 'free');

      expect(result.plan).toBe('free');
      expect(mockSubscription.save).toHaveBeenCalled();
      expect(redisService.del).toHaveBeenCalled();
    });
  });

  describe('getStorageStats', () => {
    it('should return correct storage statistics for free tier', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 5 * 1024 * 1024 * 1024; // 5GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const stats = await service.getStorageStats(mockUserId);

      expect(stats.usedGB).toBe(5);
      expect(stats.quotaGB).toBe(STORAGE_QUOTA_GB.FREE);
      expect(stats.percentageUsed).toBe(50);
      expect(stats.isUnlimited).toBe(false);
      expect(stats.remainingGB).toBe(5);
    });

    it('should return unlimited for enterprise tier', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'enterprise',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 500 * 1024 * 1024 * 1024; // 500GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const stats = await service.getStorageStats(mockUserId);

      expect(stats.isUnlimited).toBe(true);
      expect(stats.quotaGB).toBe(-1);
      expect(stats.percentageUsed).toBe(0);
    });
  });

  describe('isNearQuota', () => {
    it('should return true when usage exceeds 80% threshold', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 8.5 * 1024 * 1024 * 1024; // 8.5GB (85% of 10GB)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.isNearQuota(mockUserId);

      expect(result.isNearQuota).toBe(true);
      expect(result.percentageUsed).toBeGreaterThan(80);
      expect(result.threshold).toBe(80);
    });

    it('should return false when usage is below 80% threshold', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 5 * 1024 * 1024 * 1024; // 5GB (50% of 10GB)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.isNearQuota(mockUserId);

      expect(result.isNearQuota).toBe(false);
      expect(result.percentageUsed).toBe(50);
    });
  });

  describe('calculateOverage', () => {
    it('should return 0 when usage is within quota', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 5 * 1024 * 1024 * 1024; // 5GB (within 10GB quota)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const overage = await service.calculateOverage(mockUserId);

      expect(overage).toBe(0);
    });

    it('should calculate overage when quota is exceeded', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 12 * 1024 * 1024 * 1024; // 12GB (exceeds 10GB quota by 2GB)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const overage = await service.calculateOverage(mockUserId);

      expect(overage).toBe(2);
    });

    it('should return 0 for unlimited enterprise tier', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'enterprise',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 500 * 1024 * 1024 * 1024; // 500GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const overage = await service.calculateOverage(mockUserId);

      expect(overage).toBe(0);
    });

    it('should calculate overage for starter tier (50GB quota)', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'starter',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 55 * 1024 * 1024 * 1024; // 55GB (exceeds 50GB quota by 5GB)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const overage = await service.calculateOverage(mockUserId);

      expect(overage).toBe(5);
    });
  });

  describe('calculateOverageCharges', () => {
    it('should return 0 charges when no overage', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 5 * 1024 * 1024 * 1024; // 5GB (within quota)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const charges = await service.calculateOverageCharges(mockUserId);

      expect(charges).toBe(0);
    });

    it('should calculate charges at 60,000 IRR per GB', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 12 * 1024 * 1024 * 1024; // 12GB (2GB overage)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const charges = await service.calculateOverageCharges(mockUserId);

      expect(charges).toBe(120000); // 2GB × 60,000 IRR/GB
    });

    it('should calculate charges for fractional GB overage', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 10.5 * 1024 * 1024 * 1024; // 10.5GB (0.5GB overage)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const charges = await service.calculateOverageCharges(mockUserId);

      expect(charges).toBe(30000); // 0.5GB × 60,000 IRR/GB
    });

    it('should return 0 charges for unlimited enterprise tier', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'enterprise',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 500 * 1024 * 1024 * 1024; // 500GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const charges = await service.calculateOverageCharges(mockUserId);

      expect(charges).toBe(0);
    });
  });

  describe('getOverageInfo', () => {
    it('should return complete overage information when quota exceeded', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 13 * 1024 * 1024 * 1024; // 13GB (3GB overage)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const info = await service.getOverageInfo(mockUserId);

      expect(info.hasOverage).toBe(true);
      expect(info.overageGB).toBe(3);
      expect(info.charges).toBe(180000); // 3GB × 60,000 IRR/GB
      expect(info.usedGB).toBe(13);
      expect(info.quotaGB).toBe(10);
      expect(info.plan).toBe('free');
      expect(info.isUnlimited).toBe(false);
      expect(info.ratePerGB).toBe(60000);
    });

    it('should return no overage when within quota', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'free',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 7 * 1024 * 1024 * 1024; // 7GB (within quota)

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const info = await service.getOverageInfo(mockUserId);

      expect(info.hasOverage).toBe(false);
      expect(info.overageGB).toBe(0);
      expect(info.charges).toBe(0);
      expect(info.usedGB).toBe(7);
      expect(info.quotaGB).toBe(10);
    });

    it('should return no overage for unlimited enterprise tier', async () => {
      const mockSubscription = {
        userId: new Types.ObjectId(mockUserId),
        plan: 'enterprise',
        status: 'active',
        features: {},
        toObject: jest.fn().mockReturnThis(),
      };

      const currentUsage = 500 * 1024 * 1024 * 1024; // 500GB

      redisService.getJson.mockResolvedValue(mockSubscription);
      redisService.get.mockResolvedValue(currentUsage.toString());

      const info = await service.getOverageInfo(mockUserId);

      expect(info.hasOverage).toBe(false);
      expect(info.overageGB).toBe(0);
      expect(info.charges).toBe(0);
      expect(info.isUnlimited).toBe(true);
    });
  });
});
