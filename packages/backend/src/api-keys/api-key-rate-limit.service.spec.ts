/**
 * Tasks 18.2, 18.3 – API Authentication + Rate Limiting
 * Tests: ApiKeyRateLimitService
 * Requirements: 20.2, 20.4, 20.5
 */

import { Test, TestingModule } from '@nestjs/testing';
import { ApiKeyRateLimitService } from './api-key-rate-limit.service';
import { RedisService } from '../redis/redis.service';

const MOCK_KEY = 'test-api-key-abc123def456';

describe('ApiKeyRateLimitService (18.3)', () => {
  let service: ApiKeyRateLimitService;
  let redisService: any;

  beforeEach(async () => {
    let counter = 0;
    const counters: Record<string, number> = {};
    const ttls: Record<string, number> = {};

    redisService = {
      incr: jest.fn().mockImplementation(async (key: string) => {
        counters[key] = (counters[key] ?? 0) + 1;
        return counters[key];
      }),
      expire: jest.fn().mockImplementation(async (key: string, ttl: number) => {
        ttls[key] = ttl;
        return true;
      }),
      get: jest.fn().mockImplementation(async (key: string) =>
        counters[key] !== undefined ? String(counters[key]) : null,
      ),
      del: jest.fn().mockImplementation(async (key: string) => {
        delete counters[key];
        return 1;
      }),
      getClient: jest.fn().mockReturnValue({
        ttl: jest.fn().mockResolvedValue(3599),
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApiKeyRateLimitService,
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<ApiKeyRateLimitService>(ApiKeyRateLimitService);
  });

  describe('checkRateLimit', () => {
    it('should allow the first request', async () => {
      const result = await service.checkRateLimit(MOCK_KEY);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(ApiKeyRateLimitService.LIMIT - 1);
    });

    it('should set TTL on the first increment', async () => {
      await service.checkRateLimit(MOCK_KEY);
      expect(redisService.expire).toHaveBeenCalledWith(
        expect.stringContaining('api_rl:'),
        ApiKeyRateLimitService.WINDOW_SECONDS,
      );
    });

    it('should reject when limit is exceeded', async () => {
      // Simulate being at the limit already
      redisService.incr.mockResolvedValueOnce(ApiKeyRateLimitService.LIMIT + 1);

      const result = await service.checkRateLimit(MOCK_KEY);
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
      expect(result.retryAfter).toBeGreaterThan(0);
    });

    it('should return remaining = LIMIT - count', async () => {
      redisService.incr.mockResolvedValueOnce(100);
      const result = await service.checkRateLimit(MOCK_KEY);
      expect(result.remaining).toBe(ApiKeyRateLimitService.LIMIT - 100);
    });

    it('should include resetAt in the result', async () => {
      const result = await service.checkRateLimit(MOCK_KEY);
      expect(result.resetAt).toBeGreaterThan(Math.floor(Date.now() / 1000));
    });

    it('should fail open when Redis is unavailable', async () => {
      redisService.incr.mockRejectedValue(new Error('Redis connection refused'));
      const result = await service.checkRateLimit(MOCK_KEY);
      expect(result.allowed).toBe(true);
    });
  });

  describe('constants', () => {
    it('LIMIT should be 1000 (Requirement 20.4)', () => {
      expect(ApiKeyRateLimitService.LIMIT).toBe(1000);
    });

    it('WINDOW_SECONDS should be 3600 (1 hour)', () => {
      expect(ApiKeyRateLimitService.WINDOW_SECONDS).toBe(3600);
    });
  });

  describe('resetRateLimit', () => {
    it('should delete the Redis key', async () => {
      await service.resetRateLimit(MOCK_KEY);
      expect(redisService.del).toHaveBeenCalledWith(
        expect.stringContaining('api_rl:'),
      );
    });
  });
});
