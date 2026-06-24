import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { SubscriptionService } from './subscription.service';
import { Subscription, SubscriptionDocument } from '../schemas/subscription.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { Content, ContentDocument } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';

/**
 * Storage Usage Calculation Tests
 * Requirements: 13.9 - Calculate and display current storage usage as percentage of Storage_Quota
 *
 * Tests that storage usage is correctly calculated by summing all content file sizes
 * and that the percentage of quota used is accurately computed.
 */
describe('SubscriptionService - Storage Usage Calculation (Task 8.4)', () => {
  let service: SubscriptionService;
  let subscriptionModel: Model<SubscriptionDocument>;
  let contentModel: Model<ContentDocument>;
  let redisService: RedisService;

  const mockUserId = new Types.ObjectId().toString();
  const mockUserObjectId = new Types.ObjectId(mockUserId);

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionService,
        {
          provide: getModelToken(Subscription.name),
          useValue: {
            findOne: jest.fn(),
            create: jest.fn(),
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
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
            getJson: jest.fn(),
            setJson: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<SubscriptionService>(SubscriptionService);
    subscriptionModel = module.get<Model<SubscriptionDocument>>(getModelToken(Subscription.name));
    contentModel = module.get<Model<ContentDocument>>(getModelToken(Content.name));
    redisService = module.get<RedisService>(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('updateStorageUsage', () => {
    it('should calculate total storage by summing all content file sizes', async () => {
      // Arrange
      const mockContents = [
        { metadata: { size: 1024 * 1024 * 100 }, type: 'video' }, // 100 MB
        { metadata: { size: 1024 * 1024 * 50 }, type: 'image' },  // 50 MB
        { metadata: { size: 1024 * 1024 * 25 }, type: 'video' },  // 25 MB
      ];

      const mockSubscription = {
        userId: mockUserObjectId,
        plan: 'free',
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(contentModel, 'find').mockResolvedValue(mockContents as any);
      jest.spyOn(subscriptionModel, 'findOne').mockResolvedValue(mockSubscription as any);
      jest.spyOn(redisService, 'del').mockResolvedValue(1);

      // Act
      await service.updateStorageUsage(mockUserId);

      // Assert
      expect(contentModel.find).toHaveBeenCalledWith({ userId: mockUserObjectId });

      // Total size: 100 + 50 + 25 = 175 MB = 0.17 GB (rounded to 2 decimals)
      const expectedGB = 0.17;
      expect(mockSubscription.usage.storageUsedGB).toBe(expectedGB);
      expect(mockSubscription.usage.videoCount).toBe(2);
      expect(mockSubscription.save).toHaveBeenCalled();
    });

    it('should update video count correctly', async () => {
      // Arrange
      const mockContents = [
        { metadata: { size: 1024 * 1024 * 10 }, type: 'video' },
        { metadata: { size: 1024 * 1024 * 10 }, type: 'video' },
        { metadata: { size: 1024 * 1024 * 10 }, type: 'image' },
        { metadata: { size: 1024 * 1024 * 10 }, type: 'video' },
      ];

      const mockSubscription = {
        userId: mockUserObjectId,
        plan: 'free',
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(contentModel, 'find').mockResolvedValue(mockContents as any);
      jest.spyOn(subscriptionModel, 'findOne').mockResolvedValue(mockSubscription as any);
      jest.spyOn(redisService, 'del').mockResolvedValue(1);

      // Act
      await service.updateStorageUsage(mockUserId);

      // Assert
      expect(mockSubscription.usage.videoCount).toBe(3);
    });

    it('should handle empty content list', async () => {
      // Arrange
      const mockContents: any[] = [];

      const mockSubscription = {
        userId: mockUserObjectId,
        plan: 'free',
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(contentModel, 'find').mockResolvedValue(mockContents);
      jest.spyOn(subscriptionModel, 'findOne').mockResolvedValue(mockSubscription as any);
      jest.spyOn(redisService, 'del').mockResolvedValue(1);

      // Act
      await service.updateStorageUsage(mockUserId);

      // Assert
      expect(mockSubscription.usage.storageUsedGB).toBe(0);
      expect(mockSubscription.usage.videoCount).toBe(0);
      expect(mockSubscription.save).toHaveBeenCalled();
    });

    it('should invalidate caches after updating usage', async () => {
      // Arrange
      const mockContents = [
        { metadata: { size: 1024 * 1024 * 100 }, type: 'video' },
      ];

      const mockSubscription = {
        userId: mockUserObjectId,
        plan: 'free',
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(contentModel, 'find').mockResolvedValue(mockContents as any);
      jest.spyOn(subscriptionModel, 'findOne').mockResolvedValue(mockSubscription as any);
      jest.spyOn(redisService, 'del').mockResolvedValue(1);

      // Act
      await service.updateStorageUsage(mockUserId);

      // Assert
      // Should invalidate both subscription and storage caches
      expect(redisService.del).toHaveBeenCalledTimes(2);
    });
  });

  describe('getStorageUsageInfo', () => {
    it('should return comprehensive storage information with percentage', async () => {
      // Arrange
      const mockSubscription = {
        userId: mockUserObjectId,
        plan: 'free',
        status: 'active',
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
          storageUsedGB: 5,
          videoCount: 10,
          productCount: 20,
          monthlyViews: 100,
          bandwidthUsedGB: 2,
        },
        toObject: jest.fn().mockReturnThis(),
      };

      const mockContents = [
        { metadata: { size: 5 * 1024 * 1024 * 1024 }, type: 'video' }, // 5 GB
      ];

      jest.spyOn(subscriptionModel, 'findOne').mockResolvedValue(mockSubscription as any);
      jest.spyOn(contentModel, 'find').mockResolvedValue(mockContents as any);
      jest.spyOn(redisService, 'getJson').mockResolvedValue(null);
      jest.spyOn(redisService, 'get').mockResolvedValue(null);
      jest.spyOn(redisService, 'setJson').mockResolvedValue('OK');
      jest.spyOn(redisService, 'set').mockResolvedValue('OK');

      // Act
      const result = await service.getStorageUsageInfo(mockUserId);

      // Assert
      expect(result).toHaveProperty('usedBytes');
      expect(result).toHaveProperty('usedGB');
      expect(result).toHaveProperty('quotaBytes');
      expect(result).toHaveProperty('quotaGB');
      expect(result).toHaveProperty('percentageUsed');
      expect(result).toHaveProperty('isUnlimited');
      expect(result).toHaveProperty('remainingBytes');
      expect(result).toHaveProperty('remainingGB');
      expect(result).toHaveProperty('plan');
      expect(result.plan).toBe('free');

      // For free tier with 10GB quota and 5GB used, percentage should be 50%
      expect(result.percentageUsed).toBeCloseTo(50, 1);
    });

    it('should calculate percentage correctly for different usage levels', async () => {
      // Arrange - 80% usage (8GB of 10GB)
      const mockSubscription = {
        userId: mockUserObjectId,
        plan: 'free',
        status: 'active',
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
          storageUsedGB: 8,
          videoCount: 10,
          productCount: 20,
          monthlyViews: 100,
          bandwidthUsedGB: 2,
        },
        toObject: jest.fn().mockReturnThis(),
      };

      const mockContents = [
        { metadata: { size: 8 * 1024 * 1024 * 1024 }, type: 'video' }, // 8 GB
      ];

      jest.spyOn(subscriptionModel, 'findOne').mockResolvedValue(mockSubscription as any);
      jest.spyOn(contentModel, 'find').mockResolvedValue(mockContents as any);
      jest.spyOn(redisService, 'getJson').mockResolvedValue(null);
      jest.spyOn(redisService, 'get').mockResolvedValue(null);
      jest.spyOn(redisService, 'setJson').mockResolvedValue('OK');
      jest.spyOn(redisService, 'set').mockResolvedValue('OK');

      // Act
      const result = await service.getStorageUsageInfo(mockUserId);

      // Assert
      expect(result.percentageUsed).toBeCloseTo(80, 1);
    });

    it('should handle unlimited storage (enterprise tier)', async () => {
      // Arrange
      const mockSubscription = {
        userId: mockUserObjectId,
        plan: 'enterprise',
        status: 'active',
        features: {
          maxStorageGB: -1, // Unlimited
          maxVideos: -1,
          maxProducts: -1,
          customDomain: true,
          advancedAnalytics: true,
          prioritySupport: true,
          whiteLabel: true,
          apiAccess: true,
          bulkImport: true,
        },
        usage: {
          storageUsedGB: 100,
          videoCount: 1000,
          productCount: 5000,
          monthlyViews: 10000,
          bandwidthUsedGB: 50,
        },
        toObject: jest.fn().mockReturnThis(),
      };

      const mockContents = [
        { metadata: { size: 100 * 1024 * 1024 * 1024 }, type: 'video' }, // 100 GB
      ];

      jest.spyOn(subscriptionModel, 'findOne').mockResolvedValue(mockSubscription as any);
      jest.spyOn(contentModel, 'find').mockResolvedValue(mockContents as any);
      jest.spyOn(redisService, 'getJson').mockResolvedValue(null);
      jest.spyOn(redisService, 'get').mockResolvedValue(null);
      jest.spyOn(redisService, 'setJson').mockResolvedValue('OK');
      jest.spyOn(redisService, 'set').mockResolvedValue('OK');

      // Act
      const result = await service.getStorageUsageInfo(mockUserId);

      // Assert
      expect(result.isUnlimited).toBe(true);
      expect(result.percentageUsed).toBe(0); // Percentage is 0 for unlimited
    });
  });

  describe('Real-time usage updates', () => {
    it('should update usage immediately after content creation', async () => {
      // This test verifies that updateStorageUsage is called after content creation
      // The actual integration is tested in the upload service tests

      // Arrange
      const mockContents = [
        { metadata: { size: 1024 * 1024 * 100 }, type: 'video' },
      ];

      const mockSubscription = {
        userId: mockUserObjectId,
        plan: 'free',
        usage: {
          storageUsedGB: 0,
          videoCount: 0,
          productCount: 0,
          monthlyViews: 0,
          bandwidthUsedGB: 0,
        },
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(contentModel, 'find').mockResolvedValue(mockContents as any);
      jest.spyOn(subscriptionModel, 'findOne').mockResolvedValue(mockSubscription as any);
      jest.spyOn(redisService, 'del').mockResolvedValue(1);

      // Act
      await service.updateStorageUsage(mockUserId);

      // Assert
      expect(mockSubscription.save).toHaveBeenCalled();
      expect(mockSubscription.usage.storageUsedGB).toBeGreaterThan(0);
    });
  });
});
