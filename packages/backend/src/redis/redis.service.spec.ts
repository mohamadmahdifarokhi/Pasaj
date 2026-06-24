import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { RedisService, REDIS_KEY_PATTERNS, REDIS_TTL } from './redis.service';

describe('RedisService', () => {
  let service: RedisService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RedisService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const config = {
                'redis.host': 'localhost',
                'redis.port': 6379,
                'redis.password': undefined,
                'redis.db': 0,
                'redis.retryStrategy': (times: number) => Math.min(times * 50, 2000),
                'redis.maxRetriesPerRequest': 3,
                'redis.enableReadyCheck': true,
                'redis.enableOfflineQueue': true,
                'redis.connectTimeout': 10000,
                'redis.lazyConnect': true,
              };
              return config[key];
            }),
          },
        },
      ],
    }).compile();

    service = module.get<RedisService>(RedisService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('Key Patterns', () => {
    it('should generate correct session key', () => {
      const sessionId = 'test-session-123';
      const key = REDIS_KEY_PATTERNS.SESSION(sessionId);
      expect(key).toBe('session:test-session-123');
    });

    it('should generate correct cache key', () => {
      const key = REDIS_KEY_PATTERNS.CACHE('user', '123');
      expect(key).toBe('cache:user:123');
    });

    it('should generate correct rate limit key', () => {
      const key = REDIS_KEY_PATTERNS.RATE_LIMIT('user-123', '/api/upload');
      expect(key).toBe('ratelimit:user-123:/api/upload');
    });

    it('should generate correct upload session key', () => {
      const key = REDIS_KEY_PATTERNS.UPLOAD_SESSION('upload-456');
      expect(key).toBe('upload:upload-456');
    });

    it('should generate correct storage usage key', () => {
      const key = REDIS_KEY_PATTERNS.STORAGE_USAGE('user-789');
      expect(key).toBe('storage:user-789');
    });

    it('should generate correct processing status key', () => {
      const key = REDIS_KEY_PATTERNS.PROCESSING_STATUS('content-abc');
      expect(key).toBe('processing:content-abc');
    });

    it('should generate correct analytics buffer key', () => {
      const key = REDIS_KEY_PATTERNS.ANALYTICS_BUFFER('2024-01-01');
      expect(key).toBe('analytics:buffer:2024-01-01');
    });
  });

  describe('TTL Values', () => {
    it('should have correct TTL for sessions', () => {
      expect(REDIS_TTL.SESSION).toBe(7 * 24 * 60 * 60); // 7 days
    });

    it('should have correct TTL for cache', () => {
      expect(REDIS_TTL.CACHE_SHORT).toBe(5 * 60); // 5 minutes
      expect(REDIS_TTL.CACHE_MEDIUM).toBe(60 * 60); // 1 hour
      expect(REDIS_TTL.CACHE_LONG).toBe(24 * 60 * 60); // 24 hours
    });

    it('should have correct TTL for rate limiting', () => {
      expect(REDIS_TTL.RATE_LIMIT).toBe(15 * 60); // 15 minutes
    });

    it('should have correct TTL for upload sessions', () => {
      expect(REDIS_TTL.UPLOAD_SESSION).toBe(24 * 60 * 60); // 24 hours
    });
  });
});
