import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  CdnMonitorService,
  CDN_MONITORING_KEYS,
  CdnMetricsSnapshot,
} from './cdn-monitor.service';
import { RedisService } from '../redis';

describe('CdnMonitorService', () => {
  let service: CdnMonitorService;
  let redisService: jest.Mocked<RedisService>;

  const mockPipeline = {
    hset: jest.fn().mockReturnThis(),
    hincrbyfloat: jest.fn().mockReturnThis(),
    expire: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    zadd: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue([]),
  };

  const mockClient = {
    pipeline: jest.fn().mockReturnValue(mockPipeline),
    hgetall: jest.fn().mockResolvedValue({}),
    get: jest.fn().mockResolvedValue(null),
    zrangebyscore: jest.fn().mockResolvedValue([]),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CdnMonitorService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const config: Record<string, string> = {
                'cdn.arvancloud.apiKey': '',
                'cdn.arvancloud.endpoint': '',
                'cdn.arvancloud.publicUrl': '',
                'cdn.bunnynet.apiKey': '',
                'cdn.bunnynet.pullZoneId': '',
              };
              return config[key] || '';
            }),
          },
        },
        {
          provide: RedisService,
          useValue: {
            isReady: jest.fn().mockReturnValue(true),
            getClient: jest.fn().mockReturnValue(mockClient),
          },
        },
      ],
    }).compile();

    service = module.get<CdnMonitorService>(CdnMonitorService);
    redisService = module.get(RedisService);
  });

  describe('getMinuteBucket', () => {
    it('should return ISO string truncated to minute', () => {
      const date = new Date('2024-06-15T14:30:45.123Z');
      const bucket = service.getMinuteBucket(date);
      expect(bucket).toBe('2024-06-15T14:30');
    });

    it('should produce consistent buckets for same minute', () => {
      const d1 = new Date('2024-06-15T14:30:00.000Z');
      const d2 = new Date('2024-06-15T14:30:59.999Z');
      expect(service.getMinuteBucket(d1)).toBe(service.getMinuteBucket(d2));
    });
  });

  describe('getHourBucket', () => {
    it('should return ISO string truncated to hour', () => {
      const date = new Date('2024-06-15T14:30:45.123Z');
      const bucket = service.getHourBucket(date);
      expect(bucket).toBe('2024-06-15T14');
    });

    it('should produce consistent buckets for same hour', () => {
      const d1 = new Date('2024-06-15T14:00:00.000Z');
      const d2 = new Date('2024-06-15T14:59:59.999Z');
      expect(service.getHourBucket(d1)).toBe(service.getHourBucket(d2));
    });
  });

  describe('fetchProviderStats', () => {
    it('should return zero-state stats for arvancloud when API is not configured', async () => {
      const stats = await service.fetchProviderStats('arvancloud');

      expect(stats.provider).toBe('arvancloud');
      expect(stats.cacheHitRate).toBe(0);
      expect(stats.bandwidthBytes).toBe(0);
      expect(stats.requestsTotal).toBe(0);
      expect(stats.requestsHit).toBe(0);
      expect(stats.requestsMiss).toBe(0);
    });

    it('should return zero-state stats for bunnynet when API is not configured', async () => {
      const stats = await service.fetchProviderStats('bunnynet');

      expect(stats.provider).toBe('bunnynet');
      expect(stats.cacheHitRate).toBe(0);
      expect(stats.bandwidthBytes).toBe(0);
      expect(stats.requestsTotal).toBe(0);
    });

    it('should throw for unknown provider', async () => {
      await expect(
        service.fetchProviderStats('unknown' as any),
      ).rejects.toThrow('Unknown CDN provider: unknown');
    });
  });

  describe('recordCdnMetrics', () => {
    it('should store metrics in Redis', async () => {
      const snapshot: CdnMetricsSnapshot = {
        provider: 'arvancloud',
        timestamp: '2024-06-15T14:30:00.000Z',
        cacheHitRate: 0.85,
        cacheMissRate: 0.15,
        requestsTotal: 1000,
        requestsHit: 850,
        requestsMiss: 150,
        bandwidthBytes: 5242880,
      };

      await service.recordCdnMetrics(snapshot);

      expect(mockClient.pipeline).toHaveBeenCalled();
      expect(mockPipeline.hset).toHaveBeenCalledWith(
        expect.stringContaining('metrics:cdn:arvancloud:'),
        expect.objectContaining({
          cache_hit_rate: '0.85',
          requests_total: '1000',
          requests_hit: '850',
          requests_miss: '150',
          bandwidth_bytes: '5242880',
        }),
      );
      expect(mockPipeline.exec).toHaveBeenCalled();
    });

    it('should update Prometheus gauges', async () => {
      const snapshot: CdnMetricsSnapshot = {
        provider: 'bunnynet',
        timestamp: '2024-06-15T14:30:00.000Z',
        cacheHitRate: 0.92,
        cacheMissRate: 0.08,
        requestsTotal: 500,
        requestsHit: 460,
        requestsMiss: 40,
        bandwidthBytes: 1048576,
      };

      await service.recordCdnMetrics(snapshot);

      // Verify Prometheus metrics were updated (no throw)
      const metrics = await service.getMetrics();
      expect(metrics).toContain('cdn_cache_hit_rate');
      expect(metrics).toContain('cdn_requests_total');
      expect(metrics).toContain('cdn_bandwidth_bytes_total');
    });

    it('should skip Redis storage when Redis is not ready', async () => {
      (redisService.isReady as jest.Mock).mockReturnValue(false);

      const snapshot: CdnMetricsSnapshot = {
        provider: 'arvancloud',
        timestamp: '2024-06-15T14:30:00.000Z',
        cacheHitRate: 0.9,
        cacheMissRate: 0.1,
        requestsTotal: 100,
        requestsHit: 90,
        requestsMiss: 10,
        bandwidthBytes: 1024,
      };

      await service.recordCdnMetrics(snapshot);

      expect(mockClient.pipeline).not.toHaveBeenCalled();
    });

    it('should handle zero requests gracefully', async () => {
      const snapshot: CdnMetricsSnapshot = {
        provider: 'arvancloud',
        timestamp: '2024-06-15T14:30:00.000Z',
        cacheHitRate: 0,
        cacheMissRate: 0,
        requestsTotal: 0,
        requestsHit: 0,
        requestsMiss: 0,
        bandwidthBytes: 0,
      };

      await expect(service.recordCdnMetrics(snapshot)).resolves.not.toThrow();
    });
  });

  describe('recordCdnRequest', () => {
    it('should increment request counter for cache hit', async () => {
      await service.recordCdnRequest('arvancloud', 'hit', 50, 1024);

      const metrics = await service.getMetrics();
      expect(metrics).toContain('cdn_requests_total');
    });

    it('should increment request counter for cache miss', async () => {
      await service.recordCdnRequest('bunnynet', 'miss', 200, 2048);

      const metrics = await service.getMetrics();
      expect(metrics).toContain('cdn_requests_total');
    });

    it('should record response time in histogram', async () => {
      await service.recordCdnRequest('arvancloud', 'hit', 100, 512);

      const metrics = await service.getMetrics();
      expect(metrics).toContain('cdn_response_time_seconds');
    });
  });

  describe('getCdnHistory', () => {
    it('should return empty array when Redis is not ready', async () => {
      (redisService.isReady as jest.Mock).mockReturnValue(false);

      const result = await service.getCdnHistory('arvancloud', 60);
      expect(result).toEqual([]);
    });

    it('should return empty array when no data exists', async () => {
      mockClient.hgetall.mockResolvedValue({});

      const result = await service.getCdnHistory('arvancloud', 1);
      expect(result).toEqual([]);
    });

    it('should return historical data when available', async () => {
      mockClient.hgetall.mockResolvedValue({
        cache_hit_rate: '0.9',
        requests_total: '500',
        bandwidth_bytes: '1048576',
        timestamp: '2024-06-15T14:30:00.000Z',
      });

      const result = await service.getCdnHistory('arvancloud', 1);

      expect(result.length).toBeGreaterThan(0);
      expect(result[0].cacheHitRate).toBe(0.9);
      expect(result[0].requestsTotal).toBe(500);
      expect(result[0].bandwidthBytes).toBe(1048576);
    });
  });

  describe('getBandwidthSummary', () => {
    it('should return zero summary when Redis is not ready', async () => {
      (redisService.isReady as jest.Mock).mockReturnValue(false);

      const result = await service.getBandwidthSummary('arvancloud', 24);
      expect(result).toEqual({
        totalBytes: 0,
        averageBytesPerHour: 0,
        hourlyBreakdown: [],
      });
    });

    it('should return bandwidth summary when data exists', async () => {
      mockClient.hgetall.mockResolvedValue({
        total_bytes: '10485760',
        sample_count: '60',
      });

      const result = await service.getBandwidthSummary('arvancloud', 1);

      expect(result.totalBytes).toBe(10485760);
      expect(result.hourlyBreakdown.length).toBe(1);
    });

    it('should calculate average bytes per hour correctly', async () => {
      // Return data for first call, empty for rest
      let callCount = 0;
      mockClient.hgetall.mockImplementation(() => {
        callCount++;
        if (callCount <= 2) {
          return Promise.resolve({ total_bytes: '5000000', sample_count: '30' });
        }
        return Promise.resolve({});
      });

      const result = await service.getBandwidthSummary('arvancloud', 4);

      expect(result.totalBytes).toBe(10000000);
      expect(result.averageBytesPerHour).toBe(2500000);
    });
  });

  describe('collectCdnMetrics', () => {
    it('should collect metrics for both providers without throwing', async () => {
      await expect(service.collectCdnMetrics()).resolves.not.toThrow();
    });
  });

  describe('getMetrics', () => {
    it('should return Prometheus-formatted metrics string', async () => {
      const metrics = await service.getMetrics();
      expect(typeof metrics).toBe('string');
      expect(metrics).toContain('cdn_cache_hit_rate');
    });
  });

  describe('resetMetrics', () => {
    it('should reset all metrics without throwing', () => {
      expect(() => service.resetMetrics()).not.toThrow();
    });
  });

  describe('CDN_MONITORING_KEYS', () => {
    it('should generate correct CDN stats key', () => {
      const key = CDN_MONITORING_KEYS.CDN_STATS('arvancloud', '2024-06-15T14:30');
      expect(key).toBe('metrics:cdn:arvancloud:2024-06-15T14:30');
    });

    it('should generate correct CDN bandwidth key', () => {
      const key = CDN_MONITORING_KEYS.CDN_BANDWIDTH('bunnynet', '2024-06-15T14');
      expect(key).toBe('metrics:cdn:bandwidth:bunnynet:2024-06-15T14');
    });

    it('should generate correct cache hit rate key', () => {
      const key = CDN_MONITORING_KEYS.CDN_CACHE_HIT_RATE('arvancloud');
      expect(key).toBe('metrics:cdn:cache_hit_rate:arvancloud');
    });

    it('should have correct active providers key', () => {
      expect(CDN_MONITORING_KEYS.CDN_ACTIVE_PROVIDERS).toBe('metrics:cdn:active_providers');
    });
  });
});
