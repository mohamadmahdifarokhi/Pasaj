import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { RedisService } from '../redis/redis.service';

export interface RateLimitResult {
  /** Whether the request is allowed */
  allowed: boolean;
  /** Number of requests remaining in the current window */
  remaining: number;
  /** Unix timestamp (seconds) when the window resets */
  resetAt: number;
  /** Seconds until the window resets (for Retry-After header) */
  retryAfter: number;
}

/**
 * ApiKeyRateLimitService
 *
 * Implements a sliding-window counter rate limiter in Redis.
 * Each API key gets 1000 requests per 1-hour window.
 *
 * Redis key: `api_rl:<keyHash>` (using first 16 chars of SHA-256 for privacy)
 * Value: integer counter
 * TTL: 3600 seconds (1 hour)
 *
 * Requirements: 20.4, 20.5
 */
@Injectable()
export class ApiKeyRateLimitService {
  private readonly logger = new Logger(ApiKeyRateLimitService.name);

  /** Max requests per window */
  static readonly LIMIT = 1000;
  /** Window duration in seconds (1 hour) */
  static readonly WINDOW_SECONDS = 3600;

  constructor(private readonly redisService: RedisService) {}

  /**
   * Check and increment the rate limit counter for an API key.
   * Uses Redis INCR + EXPIRE for atomic, TTL-bounded counting.
   *
   * Requirements: 20.4, 20.5
   */
  async checkRateLimit(rawKey: string): Promise<RateLimitResult> {
    // Use a short hash of the raw key as the Redis key to avoid storing plaintext
    const keyHash = crypto
      .createHash('sha256')
      .update(rawKey)
      .digest('hex')
      .substring(0, 16);

    const redisKey = `api_rl:${keyHash}`;

    try {
      // Atomic increment
      const count = await this.redisService.incr(redisKey);

      // On first increment, set the TTL for the 1-hour window
      if (count === 1) {
        await this.redisService.expire(redisKey, ApiKeyRateLimitService.WINDOW_SECONDS);
      }

      // Calculate reset timestamp
      const ttlResult = await this.redisService.getClient().ttl(redisKey);
      const ttlSeconds = ttlResult > 0 ? ttlResult : ApiKeyRateLimitService.WINDOW_SECONDS;
      const resetAt = Math.floor(Date.now() / 1000) + ttlSeconds;

      const allowed = count <= ApiKeyRateLimitService.LIMIT;
      const remaining = Math.max(0, ApiKeyRateLimitService.LIMIT - count);

      if (!allowed) {
        this.logger.warn(
          `Rate limit exceeded for key hash ${keyHash}: ${count}/${ApiKeyRateLimitService.LIMIT}`,
        );
      }

      return {
        allowed,
        remaining,
        resetAt,
        retryAfter: allowed ? 0 : ttlSeconds,
      };
    } catch (error: any) {
      // On Redis failure, allow the request (fail open for availability)
      this.logger.error('Rate limit check failed (Redis error), allowing request', error?.message);
      return {
        allowed: true,
        remaining: ApiKeyRateLimitService.LIMIT,
        resetAt: Math.floor(Date.now() / 1000) + ApiKeyRateLimitService.WINDOW_SECONDS,
        retryAfter: 0,
      };
    }
  }

  /**
   * Get current rate limit usage for a key (for monitoring/testing).
   */
  async getRateLimitStatus(rawKey: string): Promise<{
    count: number;
    limit: number;
    remaining: number;
    resetAt: number;
  }> {
    const keyHash = crypto
      .createHash('sha256')
      .update(rawKey)
      .digest('hex')
      .substring(0, 16);

    const redisKey = `api_rl:${keyHash}`;

    try {
      const [countStr, ttlResult] = await Promise.all([
        this.redisService.get(redisKey),
        this.redisService.getClient().ttl(redisKey),
      ]);

      const count = countStr ? parseInt(countStr, 10) : 0;
      const ttlSeconds = ttlResult > 0 ? ttlResult : ApiKeyRateLimitService.WINDOW_SECONDS;
      const resetAt = Math.floor(Date.now() / 1000) + ttlSeconds;

      return {
        count,
        limit: ApiKeyRateLimitService.LIMIT,
        remaining: Math.max(0, ApiKeyRateLimitService.LIMIT - count),
        resetAt,
      };
    } catch (error: any) {
      this.logger.error('Failed to get rate limit status', error?.message);
      return {
        count: 0,
        limit: ApiKeyRateLimitService.LIMIT,
        remaining: ApiKeyRateLimitService.LIMIT,
        resetAt: Math.floor(Date.now() / 1000) + ApiKeyRateLimitService.WINDOW_SECONDS,
      };
    }
  }

  /**
   * Reset rate limit for a key (useful for testing).
   */
  async resetRateLimit(rawKey: string): Promise<void> {
    const keyHash = crypto
      .createHash('sha256')
      .update(rawKey)
      .digest('hex')
      .substring(0, 16);

    await this.redisService.del(`api_rl:${keyHash}`);
  }
}
