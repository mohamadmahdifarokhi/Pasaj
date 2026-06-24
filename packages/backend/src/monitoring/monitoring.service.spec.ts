import { Test, TestingModule } from '@nestjs/testing';
import { MonitoringService, MONITORING_KEYS, SLOW_REQUEST_THRESHOLD_MS } from './monitoring.service';
import { RedisService } from '../redis';

describe('MonitoringService', () => {
  let service: MonitoringService;
  let redisService: jest.Mocked<RedisService>;

  // Mock Redis pipeline
  const mockPipeline = {
    hincrbyfloat: jest.fn().mockReturnThis(),
    expire: jest.fn().mockReturnThis(),
    hsetnx: jest.fn().mockReturnThis(),
    hset: jest.fn().mockReturnThis(),
    zadd: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue([]),
  };

  const mockClient = {
    pipeline: jest.fn().mockReturnValue(mockPipeline),
    hmget: jest.fn().mockResolvedValue([null, null]),
    hgetall: jest.fn().mockResolvedValue({}),
    zrangebyscore: jest.fn().mockResolvedValue([]),
    zcount: jest.fn().mockResolvedValue(0),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MonitoringService,
        {
          provide: RedisService,
          useValue: {
            isReady: jest.fn().mockReturnValue(true),
            getClient: jest.fn().mockReturnValue(mockClient),
          },
        },
      ],
    }).compile();

    service = module.get<MonitoringService>(MonitoringService);
    redisService = module.get(RedisService);
  });

  describe('getMinuteBucket', () => {
    it('should return ISO string truncated to minute', () => {
      const date = new Date('2024-01-15T10:30:45.123Z');
      const bucket = service.getMinuteBucket(date);
      expect(bucket).toBe('2024-01-15T10:30');
    });

    it('should use current time when no date provided', () => {
      const before = new Date().toISOString().slice(0, 16);
      const bucket = service.getMinuteBucket();
      const after = new Date().toISOString().slice(0, 16);
      // bucket should be between before and after (inclusive)
      expect(bucket >= before).toBe(true);
      expect(bucket <= after).toBe(true);
    });

    it('should produce consistent buckets for same minute', () => {
      const d1 = new Date('2024-01-15T10:30:00.000Z');
      const d2 = new Date('2024-01-15T10:30:59.999Z');
      expect(service.getMinuteBucket(d1)).toBe(service.getMinuteBucket(d2));
    });

    it('should produce different buckets for different minutes', () => {
      const d1 = new Date('2024-01-15T10:30:00.000Z');
      const d2 = new Date('2024-01-15T10:31:00.000Z');
      expect(service.getMinuteBucket(d1)).not.toBe(service.getMinuteBucket(d2));
    });
  });

  describe('normalizeEndpoint', () => {
    it('should normalize MongoDB ObjectId in path', () => {
      const result = service.normalizeEndpoint('GET', '/api/products/507f1f77bcf86cd799439011');
      expect(result).toBe('GET:/api/products/:id');
    });

    it('should normalize UUID in path', () => {
      const result = service.normalizeEndpoint(
        'GET',
        '/api/users/550e8400-e29b-41d4-a716-446655440000',
      );
      expect(result).toBe('GET:/api/users/:id');
    });

    it('should normalize numeric IDs in path', () => {
      const result = service.normalizeEndpoint('GET', '/api/items/123');
      expect(result).toBe('GET:/api/items/:id');
    });

    it('should uppercase the method', () => {
      const result = service.normalizeEndpoint('post', '/api/products');
      expect(result).toBe('POST:/api/products');
    });

    it('should keep paths without IDs unchanged', () => {
      const result = service.normalizeEndpoint('GET', '/api/products');
      expect(result).toBe('GET:/api/products');
    });
  });

  describe('recordResponseTime', () => {
    it('should record response time in Redis', async () => {
      await service.recordResponseTime('GET', '/api/products', 150, 200);

      expect(redisService.getClient).toHaveBeenCalled();
      expect(mockClient.pipeline).toHaveBeenCalled();
      expect(mockPipeline.hincrbyfloat).toHaveBeenCalledWith(
        expect.stringContaining('metrics:stats:'),
        'count',
        1,
      );
      expect(mockPipeline.hincrbyfloat).toHaveBeenCalledWith(
        expect.stringContaining('metrics:stats:'),
        'total_ms',
        150,
      );
      expect(mockPipeline.exec).toHaveBeenCalled();
    });

    it('should record error count for 5xx responses', async () => {
      await service.recordResponseTime('GET', '/api/products', 150, 500);

      expect(mockPipeline.hincrbyfloat).toHaveBeenCalledWith(
        expect.stringContaining('metrics:stats:'),
        'error_count',
        1,
      );
    });

    it('should not record error count for 2xx responses', async () => {
      await service.recordResponseTime('GET', '/api/products', 150, 200);

      const errorCountCalls = (mockPipeline.hincrbyfloat as jest.Mock).mock.calls.filter(
        (call) => call[1] === 'error_count',
      );
      expect(errorCountCalls).toHaveLength(0);
    });

    it('should not record error count for 4xx responses', async () => {
      await service.recordResponseTime('GET', '/api/products', 150, 404);

      const errorCountCalls = (mockPipeline.hincrbyfloat as jest.Mock).mock.calls.filter(
        (call) => call[1] === 'error_count',
      );
      expect(errorCountCalls).toHaveLength(0);
    });

    it('should skip recording when Redis is not ready', async () => {
      (redisService.isReady as jest.Mock).mockReturnValue(false);

      await service.recordResponseTime('GET', '/api/products', 150, 200);

      expect(redisService.getClient).not.toHaveBeenCalled();
    });

    it('should handle Redis errors gracefully', async () => {
      mockPipeline.exec.mockRejectedValueOnce(new Error('Redis error'));

      // Should not throw
      await expect(
        service.recordResponseTime('GET', '/api/products', 150, 200),
      ).resolves.not.toThrow();
    });

    it('should set TTL on stats key', async () => {
      await service.recordResponseTime('GET', '/api/products', 150, 200);

      expect(mockPipeline.expire).toHaveBeenCalledWith(
        expect.stringContaining('metrics:stats:'),
        expect.any(Number),
      );
    });

    it('should track active endpoints', async () => {
      await service.recordResponseTime('GET', '/api/products', 150, 200);

      expect(mockPipeline.zadd).toHaveBeenCalledWith(
        MONITORING_KEYS.ACTIVE_ENDPOINTS,
        expect.any(Number),
        expect.stringContaining('GET:/api/products'),
      );
    });
  });

  describe('getResponseTimeStats', () => {
    it('should return empty array when Redis is not ready', async () => {
      (redisService.isReady as jest.Mock).mockReturnValue(false);

      const result = await service.getResponseTimeStats();
      expect(result).toEqual([]);
    });

    it('should return empty array when no data exists', async () => {
      mockClient.zrangebyscore.mockResolvedValue([]);

      const result = await service.getResponseTimeStats();
      expect(result).toEqual([]);
    });

    it('should return stats for endpoints with data', async () => {
      const endpoint = 'GET:/api/products';
      mockClient.zrangebyscore.mockResolvedValue([endpoint]);
      mockClient.hgetall.mockResolvedValue({
        count: '10',
        total_ms: '1500',
        min_ms: '100',
        max_ms: '300',
        error_count: '1',
      });

      const result = await service.getResponseTimeStats(undefined, 1);

      expect(result.length).toBeGreaterThan(0);
      const stat = result[0];
      expect(stat.endpoint).toBe(endpoint);
      expect(stat.count).toBe(10);
      expect(stat.totalMs).toBe(1500);
      expect(stat.minMs).toBe(100);
      expect(stat.maxMs).toBe(300);
      expect(stat.avgMs).toBe(150);
      expect(stat.errorCount).toBe(1);
      expect(stat.errorRate).toBeCloseTo(0.1);
    });

    it('should filter by specific endpoint', async () => {
      const endpoint = 'GET:/api/products';
      mockClient.hgetall.mockResolvedValue({
        count: '5',
        total_ms: '500',
        min_ms: '80',
        max_ms: '150',
        error_count: '0',
      });

      const result = await service.getResponseTimeStats(endpoint, 1);

      // Should not call zrangebyscore when endpoint is specified
      expect(mockClient.zrangebyscore).not.toHaveBeenCalled();
    });
  });

  describe('getSystemMetrics', () => {
    it('should return system metrics', async () => {
      const metrics = await service.getSystemMetrics();

      expect(metrics).toHaveProperty('uptime');
      expect(metrics).toHaveProperty('memoryUsage');
      expect(metrics).toHaveProperty('cpuUsage');
      expect(metrics).toHaveProperty('activeEndpoints');
      expect(typeof metrics.uptime).toBe('number');
      expect(metrics.uptime).toBeGreaterThanOrEqual(0);
    });

    it('should return 0 active endpoints when Redis is not ready', async () => {
      (redisService.isReady as jest.Mock).mockReturnValue(false);

      const metrics = await service.getSystemMetrics();
      expect(metrics.activeEndpoints).toBe(0);
    });

    it('should return active endpoint count from Redis', async () => {
      mockClient.zcount.mockResolvedValue(5);

      const metrics = await service.getSystemMetrics();
      expect(metrics.activeEndpoints).toBe(5);
    });
  });

  describe('SLOW_REQUEST_THRESHOLD_MS', () => {
    it('should be 1000ms (1 second) per requirement 23.2', () => {
      expect(SLOW_REQUEST_THRESHOLD_MS).toBe(1000);
    });
  });

  describe('MONITORING_KEYS', () => {
    it('should generate correct response times key', () => {
      const key = MONITORING_KEYS.RESPONSE_TIMES('GET:/api/products', '2024-01-15T10:30');
      expect(key).toBe('metrics:response_times:GET:/api/products:2024-01-15T10:30');
    });

    it('should generate correct endpoint stats key', () => {
      const key = MONITORING_KEYS.ENDPOINT_STATS('GET:/api/products', '2024-01-15T10:30');
      expect(key).toBe('metrics:stats:GET:/api/products:2024-01-15T10:30');
    });

    it('should have correct active endpoints key', () => {
      expect(MONITORING_KEYS.ACTIVE_ENDPOINTS).toBe('metrics:active_endpoints');
    });
  });
});
