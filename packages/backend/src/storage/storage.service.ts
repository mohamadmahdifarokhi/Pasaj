import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Content, ContentDocument } from '../schemas/content.schema';
import { RedisService, REDIS_KEY_PATTERNS, REDIS_TTL } from '../redis/redis.service';
import { STORAGE_QUOTA_GB } from '@pasaj/shared';

/**
 * Storage Service
 * Handles storage quota calculation and validation
 * Requirements: 3.6, 13.2, 13.9
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(
    @InjectModel(Content.name)
    private readonly contentModel: Model<ContentDocument>,
    private readonly redisService: RedisService,
  ) {}

  /**
   * Calculate current storage usage for a user
   * Requirements: 13.9
   */
  async calculateStorageUsage(userId: string): Promise<number> {
    // Check Redis cache first
    const cacheKey = REDIS_KEY_PATTERNS.STORAGE_USAGE(userId);
    const cachedUsage = await this.redisService.get(cacheKey);

    if (cachedUsage) {
      this.logger.debug(`Storage usage for user ${userId} retrieved from cache: ${cachedUsage} bytes`);
      return parseInt(cachedUsage, 10);
    }

    // Calculate from database
    const contents = await this.contentModel.find({ userId: new Types.ObjectId(userId) });
    const totalSize = contents.reduce((sum, content) => sum + content.metadata.size, 0);

    // Cache for 1 hour
    await this.redisService.set(cacheKey, totalSize.toString(), REDIS_TTL.STORAGE_USAGE);

    this.logger.debug(`Storage usage for user ${userId} calculated: ${totalSize} bytes`);

    return totalSize;
  }

  /**
   * Get storage quota limit for a subscription plan
   * Requirements: 13.2
   */
  getStorageQuota(plan: 'free' | 'pro' | 'enterprise'): number {
    const quotaMap = {
      free: STORAGE_QUOTA_GB.FREE * 1024 * 1024 * 1024, // Convert GB to bytes
      pro: STORAGE_QUOTA_GB.GROWTH * 1024 * 1024 * 1024, // Pro maps to Growth tier
      enterprise: Infinity, // Unlimited
    };

    return quotaMap[plan];
  }

  /**
   * Get storage usage statistics including percentage
   * Requirements: 13.9
   */
  async getStorageStats(
    userId: string,
    plan: 'free' | 'pro' | 'enterprise',
  ): Promise<{
    usedBytes: number;
    quotaBytes: number;
    usedGB: number;
    quotaGB: number;
    percentageUsed: number;
    isUnlimited: boolean;
    remainingBytes: number;
    remainingGB: number;
  }> {
    const usedBytes = await this.calculateStorageUsage(userId);
    const quotaBytes = this.getStorageQuota(plan);
    const isUnlimited = quotaBytes === Infinity;

    // Convert to GB for display
    const usedGB = usedBytes / (1024 * 1024 * 1024);
    const quotaGB = isUnlimited ? -1 : quotaBytes / (1024 * 1024 * 1024);

    // Calculate percentage (0-100)
    const percentageUsed = isUnlimited ? 0 : Math.min(100, (usedBytes / quotaBytes) * 100);

    // Calculate remaining
    const remainingBytes = isUnlimited ? Infinity : Math.max(0, quotaBytes - usedBytes);
    const remainingGB = isUnlimited ? -1 : remainingBytes / (1024 * 1024 * 1024);

    this.logger.debug(
      `Storage stats for user ${userId}: ${this.formatBytes(usedBytes)} / ${this.formatBytes(quotaBytes)} (${percentageUsed.toFixed(2)}%)`,
    );

    return {
      usedBytes,
      quotaBytes,
      usedGB: Math.round(usedGB * 100) / 100, // Round to 2 decimal places
      quotaGB: Math.round(quotaGB * 100) / 100,
      percentageUsed: Math.round(percentageUsed * 100) / 100,
      isUnlimited,
      remainingBytes,
      remainingGB: Math.round(remainingGB * 100) / 100,
    };
  }

  /**
   * Check if user has enough storage quota for a new file
   * Requirements: 3.6, 13.2
   */
  async checkQuota(
    userId: string,
    fileSize: number,
    plan: 'free' | 'pro' | 'enterprise',
  ): Promise<{
    allowed: boolean;
    currentUsage: number;
    quota: number;
    newUsage: number;
    message?: string;
  }> {
    const currentUsage = await this.calculateStorageUsage(userId);
    const quota = this.getStorageQuota(plan);
    const newUsage = currentUsage + fileSize;

    const allowed = newUsage <= quota;

    let message: string | undefined;
    if (!allowed) {
      message = `Storage quota exceeded. Current usage: ${this.formatBytes(currentUsage)}, ` +
                `Quota: ${this.formatBytes(quota)}, ` +
                `File size: ${this.formatBytes(fileSize)}, ` +
                `Would exceed by: ${this.formatBytes(newUsage - quota)}`;
    }

    this.logger.debug(
      `Quota check for user ${userId}: ${allowed ? 'ALLOWED' : 'DENIED'} - ` +
      `${this.formatBytes(newUsage)} / ${this.formatBytes(quota)}`,
    );

    return {
      allowed,
      currentUsage,
      quota,
      newUsage,
      message,
    };
  }

  /**
   * Invalidate storage usage cache for a user
   * Should be called when content is added or removed
   */
  async invalidateCache(userId: string): Promise<void> {
    const cacheKey = REDIS_KEY_PATTERNS.STORAGE_USAGE(userId);
    await this.redisService.del(cacheKey);
    this.logger.debug(`Storage cache invalidated for user ${userId}`);
  }

  /**
   * Format bytes to human-readable string
   */
  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    if (bytes === Infinity) return 'Unlimited';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Get storage quota warning threshold (80%)
   * Requirements: 13.10
   */
  async isNearQuota(
    userId: string,
    plan: 'free' | 'pro' | 'enterprise',
  ): Promise<{
    isNearQuota: boolean;
    percentageUsed: number;
    threshold: number;
  }> {
    const stats = await this.getStorageStats(userId, plan);
    const threshold = 80; // 80% threshold for warnings

    return {
      isNearQuota: !stats.isUnlimited && stats.percentageUsed >= threshold,
      percentageUsed: stats.percentageUsed,
      threshold,
    };
  }
}
