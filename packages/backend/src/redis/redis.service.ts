import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Redis key patterns for different use cases
 */
export const REDIS_KEY_PATTERNS = {
  // Session keys: session:{sessionId}
  SESSION: (sessionId: string) => `session:${sessionId}`,

  // Cache keys: cache:{resource}:{id}
  CACHE: (resource: string, id: string) => `cache:${resource}:${id}`,

  // Rate limiting keys: ratelimit:{userId}:{endpoint}
  RATE_LIMIT: (userId: string, endpoint: string) => `ratelimit:${userId}:${endpoint}`,

  // Upload session keys: upload:{sessionId}
  UPLOAD_SESSION: (sessionId: string) => `upload:${sessionId}`,

  // Batch upload session keys: batch_upload:{batchId}
  BATCH_UPLOAD_SESSION: (batchId: string) => `batch_upload:${batchId}`,

  // User storage usage cache: storage:{userId}
  STORAGE_USAGE: (userId: string) => `storage:${userId}`,

  // Subscription cache: subscription:{userId}
  SUBSCRIPTION: (userId: string) => `subscription:${userId}`,

  // Content processing status: processing:{contentId}
  PROCESSING_STATUS: (contentId: string) => `processing:${contentId}`,

  // Analytics buffer: analytics:buffer:{date}
  ANALYTICS_BUFFER: (date: string) => `analytics:buffer:${date}`,

  // Storage warning notification sent: storage_warning:{userId}
  STORAGE_WARNING_SENT: (userId: string) => `storage_warning:${userId}`,

  // Low stock alert sent: low_stock_alert:{productId}
  LOW_STOCK_ALERT: (productId: string) => `low_stock_alert:${productId}`,
} as const;

/**
 * TTL values in seconds
 */
export const REDIS_TTL = {
  SESSION: 7 * 24 * 60 * 60, // 7 days
  CACHE_SHORT: 5 * 60, // 5 minutes
  CACHE_MEDIUM: 60 * 60, // 1 hour
  CACHE_LONG: 24 * 60 * 60, // 24 hours
  RATE_LIMIT: 15 * 60, // 15 minutes
  UPLOAD_SESSION: 24 * 60 * 60, // 24 hours
  STORAGE_USAGE: 60 * 60, // 1 hour
  SUBSCRIPTION: 60 * 60, // 1 hour
  PROCESSING_STATUS: 60 * 60, // 1 hour
  ANALYTICS_BUFFER: 10 * 60, // 10 minutes
} as const;

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis;
  private isConnected = false;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    await this.connect();
  }

  async onModuleDestroy() {
    await this.disconnect();
  }

  /**
   * Establish Redis connection with retry logic
   */
  private async connect(): Promise<void> {
    const redisConfig = {
      host: this.configService.get<string>('redis.host'),
      port: this.configService.get<number>('redis.port'),
      password: this.configService.get<string>('redis.password'),
      db: this.configService.get<number>('redis.db'),
      retryStrategy: this.configService.get<(times: number) => number>(
        'redis.retryStrategy',
      ),
      maxRetriesPerRequest: this.configService.get<number>(
        'redis.maxRetriesPerRequest',
      ),
      enableReadyCheck: this.configService.get<boolean>('redis.enableReadyCheck'),
      enableOfflineQueue: this.configService.get<boolean>(
        'redis.enableOfflineQueue',
      ),
      connectTimeout: this.configService.get<number>('redis.connectTimeout'),
      lazyConnect: true, // Don't auto-connect
    };

    this.client = new Redis(redisConfig);

    this.client.on('connect', () => {
      this.logger.log('Redis client connecting...');
    });

    this.client.on('ready', () => {
      this.isConnected = true;
      this.logger.log('Redis client connected and ready');
    });

    this.client.on('error', (error) => {
      this.logger.error('Redis client error:', error);
      this.isConnected = false;
    });

    this.client.on('close', () => {
      this.logger.warn('Redis connection closed');
      this.isConnected = false;
    });

    this.client.on('reconnecting', () => {
      this.logger.log('Redis client reconnecting...');
    });

    try {
      await this.client.connect();
    } catch (error) {
      this.logger.error('Failed to connect to Redis:', error);
      // Don't throw - allow the app to start without Redis
      // Redis will reconnect automatically via retryStrategy
      this.logger.warn('Application will continue without Redis. Redis will reconnect automatically.');
    }
  }

  /**
   * Disconnect from Redis
   */
  private async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.logger.log('Redis client disconnected');
    }
  }

  /**
   * Get the Redis client instance
   */
  getClient(): Redis {
    if (!this.isConnected) {
      throw new Error('Redis client is not connected');
    }
    return this.client;
  }

  /**
   * Check if Redis is connected
   */
  isReady(): boolean {
    return this.isConnected;
  }

  /**
   * Set a key with optional TTL
   */
  async set(key: string, value: string, ttl?: number): Promise<void> {
    if (ttl) {
      await this.client.setex(key, ttl, value);
    } else {
      await this.client.set(key, value);
    }
  }

  /**
   * Get a key value
   */
  async get(key: string): Promise<string | null> {
    return await this.client.get(key);
  }

  /**
   * Delete a key
   */
  async del(key: string): Promise<number> {
    return await this.client.del(key);
  }

  /**
   * Check if key exists
   */
  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(key);
    return result === 1;
  }

  /**
   * Set key expiration
   */
  async expire(key: string, seconds: number): Promise<boolean> {
    const result = await this.client.expire(key, seconds);
    return result === 1;
  }

  /**
   * Increment a key value
   */
  async incr(key: string): Promise<number> {
    return await this.client.incr(key);
  }

  /**
   * Decrement a key value
   */
  async decr(key: string): Promise<number> {
    return await this.client.decr(key);
  }

  /**
   * Set JSON value
   */
  async setJson<T>(key: string, value: T, ttl?: number): Promise<void> {
    const jsonString = JSON.stringify(value);
    await this.set(key, jsonString, ttl);
  }

  /**
   * Get JSON value
   */
  async getJson<T>(key: string): Promise<T | null> {
    const value = await this.get(key);
    if (!value) return null;
    try {
      return JSON.parse(value) as T;
    } catch (error) {
      this.logger.error(`Failed to parse JSON for key ${key}:`, error);
      return null;
    }
  }

  /**
   * Get multiple keys
   */
  async mget(...keys: string[]): Promise<(string | null)[]> {
    return await this.client.mget(...keys);
  }

  /**
   * Delete keys by pattern
   */
  async delByPattern(pattern: string): Promise<number> {
    const keys = await this.client.keys(pattern);
    if (keys.length === 0) return 0;
    return await this.client.del(...keys);
  }

  /**
   * Get keys by pattern
   */
  async keys(pattern: string): Promise<string[]> {
    return await this.client.keys(pattern);
  }

  /**
   * Hash operations
   */
  async hset(key: string, field: string, value: string): Promise<number> {
    return await this.client.hset(key, field, value);
  }

  async hget(key: string, field: string): Promise<string | null> {
    return await this.client.hget(key, field);
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    return await this.client.hgetall(key);
  }

  async hdel(key: string, ...fields: string[]): Promise<number> {
    return await this.client.hdel(key, ...fields);
  }

  /**
   * List operations
   */
  async lpush(key: string, ...values: string[]): Promise<number> {
    return await this.client.lpush(key, ...values);
  }

  async rpush(key: string, ...values: string[]): Promise<number> {
    return await this.client.rpush(key, ...values);
  }

  async lpop(key: string): Promise<string | null> {
    return await this.client.lpop(key);
  }

  async rpop(key: string): Promise<string | null> {
    return await this.client.rpop(key);
  }

  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    return await this.client.lrange(key, start, stop);
  }

  /**
   * Set operations
   */
  async sadd(key: string, ...members: string[]): Promise<number> {
    return await this.client.sadd(key, ...members);
  }

  async smembers(key: string): Promise<string[]> {
    return await this.client.smembers(key);
  }

  async sismember(key: string, member: string): Promise<boolean> {
    const result = await this.client.sismember(key, member);
    return result === 1;
  }

  async srem(key: string, ...members: string[]): Promise<number> {
    return await this.client.srem(key, ...members);
  }
}
