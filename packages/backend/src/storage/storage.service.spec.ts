import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { StorageService } from './storage.service';
import { Content } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';
import { STORAGE_QUOTA_GB } from '@pasaj/shared';

describe('StorageService', () => {
  let service: StorageService;
  let contentModel: any;
  let redisService: any;

  const mockUserId = '507f1f77bcf86cd799439011';

  beforeEach(async () => {
    // Mock Content model
    contentModel = {
      find: jest.fn(),
    };

    // Mock Redis service
    redisService = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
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

    service = module.get<StorageService>(StorageService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('calculateStorageUsage', () => {
    it('should return cached usage if available', async () => {
      const cachedUsage = '5368709120'; // 5GB in bytes
      redisService.get.mockResolvedValue(cachedUsage);

      const result = await service.calculateStorageUsage(mockUserId);

      expect(result).toBe(5368709120);
      expect(redisService.get).toHaveBeenCalledWith(`storage:${mockUserId}`);
      expect(contentModel.find).not.toHaveBeenCalled();
    });

    it('should calculate usage from database if not cached', async () => {
      redisService.get.mockResolvedValue(null);

      const mockContents = [
        { metadata: { size: 1073741824 } }, // 1GB
        { metadata: { size: 2147483648 } }, // 2GB
        { metadata: { size: 1073741824 } }, // 1GB
      ];

      contentModel.find.mockResolvedValue(mockContents);

      const result = await service.calculateStorageUsage(mockUserId);

      expect(result).toBe(4294967296); // 4GB total
      expect(contentModel.find).toHaveBeenCalled();
      expect(redisService.set).toHaveBeenCalledWith(
        `storage:${mockUserId}`,
        '4294967296',
        3600, // 1 hour TTL
      );
    });

    it('should return 0 if user has no content', async () => {
      redisService.get.mockResolvedValue(null);
      contentModel.find.mockResolvedValue([]);

      const result = await service.calculateStorageUsage(mockUserId);

      expect(result).toBe(0);
    });
  });

  describe('getStorageQuota', () => {
    it('should return correct quota for free plan', () => {
      const quota = service.getStorageQuota('free');
      expect(quota).toBe(STORAGE_QUOTA_GB.FREE * 1024 * 1024 * 1024);
    });

    it('should return correct quota for pro plan', () => {
      const quota = service.getStorageQuota('pro');
      expect(quota).toBe(STORAGE_QUOTA_GB.GROWTH * 1024 * 1024 * 1024);
    });

    it('should return Infinity for enterprise plan', () => {
      const quota = service.getStorageQuota('enterprise');
      expect(quota).toBe(Infinity);
    });
  });

  describe('getStorageStats', () => {
    it('should return correct stats for free plan', async () => {
      const usedBytes = 5 * 1024 * 1024 * 1024; // 5GB
      redisService.get.mockResolvedValue(usedBytes.toString());

      const stats = await service.getStorageStats(mockUserId, 'free');

      expect(stats.usedBytes).toBe(usedBytes);
      expect(stats.usedGB).toBe(5);
      expect(stats.quotaGB).toBe(STORAGE_QUOTA_GB.FREE);
      expect(stats.percentageUsed).toBe(50); // 5GB / 10GB = 50%
      expect(stats.isUnlimited).toBe(false);
      expect(stats.remainingGB).toBe(5);
    });

    it('should return correct stats for enterprise plan (unlimited)', async () => {
      const usedBytes = 100 * 1024 * 1024 * 1024; // 100GB
      redisService.get.mockResolvedValue(usedBytes.toString());

      const stats = await service.getStorageStats(mockUserId, 'enterprise');

      expect(stats.usedBytes).toBe(usedBytes);
      expect(stats.usedGB).toBe(100);
      expect(stats.quotaGB).toBe(-1);
      expect(stats.percentageUsed).toBe(0);
      expect(stats.isUnlimited).toBe(true);
      expect(stats.remainingGB).toBe(-1);
    });

    it('should cap percentage at 100% when over quota', async () => {
      const usedBytes = 12 * 1024 * 1024 * 1024; // 12GB (over 10GB quota)
      redisService.get.mockResolvedValue(usedBytes.toString());

      const stats = await service.getStorageStats(mockUserId, 'free');

      expect(stats.percentageUsed).toBe(100); // Capped at 100%
      expect(stats.remainingGB).toBe(0); // No remaining space
    });
  });

  describe('checkQuota', () => {
    it('should allow upload when within quota', async () => {
      const currentUsage = 5 * 1024 * 1024 * 1024; // 5GB
      const fileSize = 1 * 1024 * 1024 * 1024; // 1GB
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.checkQuota(mockUserId, fileSize, 'free');

      expect(result.allowed).toBe(true);
      expect(result.currentUsage).toBe(currentUsage);
      expect(result.newUsage).toBe(currentUsage + fileSize);
      expect(result.message).toBeUndefined();
    });

    it('should reject upload when exceeding quota', async () => {
      const currentUsage = 9.5 * 1024 * 1024 * 1024; // 9.5GB
      const fileSize = 1 * 1024 * 1024 * 1024; // 1GB
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.checkQuota(mockUserId, fileSize, 'free');

      expect(result.allowed).toBe(false);
      expect(result.message).toContain('Storage quota exceeded');
      expect(result.message).toContain('Would exceed by');
    });

    it('should always allow upload for enterprise plan', async () => {
      const currentUsage = 500 * 1024 * 1024 * 1024; // 500GB
      const fileSize = 100 * 1024 * 1024 * 1024; // 100GB
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.checkQuota(mockUserId, fileSize, 'enterprise');

      expect(result.allowed).toBe(true);
    });

    it('should allow upload exactly at quota limit', async () => {
      const currentUsage = 9 * 1024 * 1024 * 1024; // 9GB
      const fileSize = 1 * 1024 * 1024 * 1024; // 1GB
      redisService.get.mockResolvedValue(currentUsage.toString());

      const result = await service.checkQuota(mockUserId, fileSize, 'free');

      expect(result.allowed).toBe(true);
      expect(result.newUsage).toBe(10 * 1024 * 1024 * 1024); // Exactly 10GB
    });
  });

  describe('isNearQuota', () => {
    it('should return true when usage is at 80% threshold', async () => {
      const usedBytes = 8 * 1024 * 1024 * 1024; // 8GB (80% of 10GB)
      redisService.get.mockResolvedValue(usedBytes.toString());

      const result = await service.isNearQuota(mockUserId, 'free');

      expect(result.isNearQuota).toBe(true);
      expect(result.percentageUsed).toBe(80);
      expect(result.threshold).toBe(80);
    });

    it('should return false when usage is below 80% threshold', async () => {
      const usedBytes = 7 * 1024 * 1024 * 1024; // 7GB (70% of 10GB)
      redisService.get.mockResolvedValue(usedBytes.toString());

      const result = await service.isNearQuota(mockUserId, 'free');

      expect(result.isNearQuota).toBe(false);
      expect(result.percentageUsed).toBe(70);
    });

    it('should return false for enterprise plan (unlimited)', async () => {
      const usedBytes = 100 * 1024 * 1024 * 1024; // 100GB
      redisService.get.mockResolvedValue(usedBytes.toString());

      const result = await service.isNearQuota(mockUserId, 'enterprise');

      expect(result.isNearQuota).toBe(false);
      expect(result.percentageUsed).toBe(0);
    });
  });

  describe('invalidateCache', () => {
    it('should delete cache key for user', async () => {
      await service.invalidateCache(mockUserId);

      expect(redisService.del).toHaveBeenCalledWith(`storage:${mockUserId}`);
    });
  });

  describe('formatBytes', () => {
    it('should format 0 bytes correctly', () => {
      expect(service.formatBytes(0)).toBe('0 Bytes');
    });

    it('should format bytes correctly', () => {
      expect(service.formatBytes(500)).toBe('500 Bytes');
    });

    it('should format KB correctly', () => {
      expect(service.formatBytes(1024)).toBe('1 KB');
      expect(service.formatBytes(1536)).toBe('1.5 KB');
    });

    it('should format MB correctly', () => {
      expect(service.formatBytes(1048576)).toBe('1 MB');
      expect(service.formatBytes(5242880)).toBe('5 MB');
    });

    it('should format GB correctly', () => {
      expect(service.formatBytes(1073741824)).toBe('1 GB');
      expect(service.formatBytes(5368709120)).toBe('5 GB');
    });

    it('should format Infinity correctly', () => {
      expect(service.formatBytes(Infinity)).toBe('Unlimited');
    });
  });
});
