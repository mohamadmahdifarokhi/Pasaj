import { Injectable, Logger, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Subscription, SubscriptionDocument } from '../schemas/subscription.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { Content, ContentDocument } from '../schemas/content.schema';
import { RedisService, REDIS_KEY_PATTERNS, REDIS_TTL } from '../redis/redis.service';
import {
  STORAGE_QUOTA_GB,
  SubscriptionTier,
  SUBSCRIPTION_FEATURES,
  SubscriptionFeatures
} from '@pasaj/shared';

/**
 * Subscription Service
 * Handles subscription tier enforcement and feature access control
 * Requirements: 13.2, 13.3, 13.4
 */
@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    @InjectModel(Subscription.name)
    private readonly subscriptionModel: Model<SubscriptionDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(Content.name)
    private readonly contentModel: Model<ContentDocument>,
    private readonly redisService: RedisService,
  ) {}

  /**
   * Get subscription for a user
   * Requirements: 13.2
   */
  async getSubscription(userId: string): Promise<SubscriptionDocument> {
    // Try cache first
    const cacheKey = REDIS_KEY_PATTERNS.SUBSCRIPTION(userId);
    const cached = await this.redisService.getJson<any>(cacheKey);

    if (cached) {
      this.logger.debug(`Subscription for user ${userId} retrieved from cache`);
      return cached;
    }

    // Get from database
    const subscription = await this.subscriptionModel.findOne({
      userId: new Types.ObjectId(userId),
    });

    if (!subscription) {
      throw new ForbiddenException('Subscription not found');
    }

    // Cache for 1 hour
    await this.redisService.setJson(cacheKey, subscription.toObject(), REDIS_TTL.SUBSCRIPTION);

    return subscription;
  }

  /**
   * Check if user has access to a specific feature
   * Requirements: 13.2
   */
  async checkFeatureAccess(userId: string, feature: keyof SubscriptionFeatures): Promise<boolean> {
    const subscription = await this.getSubscription(userId);

    // Map plan to tier
    const tierMap: Record<string, SubscriptionTier> = {
      free: 'free',
      starter: 'starter',
      growth: 'growth',
      enterprise: 'enterprise',
    };

    const tier = tierMap[subscription.plan] || 'free';
    const features = SUBSCRIPTION_FEATURES[tier];

    // For boolean features, return the value directly
    if (typeof features[feature] === 'boolean') {
      return features[feature] as boolean;
    }

    // For numeric features, return true if > 0 (or -1 for unlimited)
    if (typeof features[feature] === 'number') {
      const value = features[feature] as number;
      return value === -1 || value > 0;
    }

    return false;
  }

  /**
   * Enforce storage quota before operations
   * Requirements: 13.2, 13.3, 13.4
   */
  async enforceStorageQuota(
    userId: string,
    additionalSize: number,
  ): Promise<{
    allowed: boolean;
    currentUsage: number;
    quota: number;
    newUsage: number;
    message?: string;
  }> {
    const subscription = await this.getSubscription(userId);

    // Calculate current storage usage
    const currentUsage = await this.calculateStorageUsage(userId);

    // Get quota for the tier
    const quota = this.getStorageQuotaBytes(subscription.plan);

    // Calculate new usage
    const newUsage = currentUsage + additionalSize;

    // Check if allowed
    const allowed = quota === -1 || newUsage <= quota; // -1 means unlimited

    let message: string | undefined;
    if (!allowed) {
      message = `Storage quota exceeded. Current usage: ${this.formatBytes(currentUsage)}, ` +
                `Quota: ${this.formatBytes(quota)}, ` +
                `Additional size: ${this.formatBytes(additionalSize)}, ` +
                `Would exceed by: ${this.formatBytes(newUsage - quota)}`;
    }

    this.logger.debug(
      `Storage quota check for user ${userId}: ${allowed ? 'ALLOWED' : 'DENIED'} - ` +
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
   * Get storage quota in bytes for a subscription plan
   * Requirements: 13.2
   */
  private getStorageQuotaBytes(plan: string): number {
    const quotaMap: Record<string, number> = {
      free: STORAGE_QUOTA_GB.FREE * 1024 * 1024 * 1024,
      starter: STORAGE_QUOTA_GB.STARTER * 1024 * 1024 * 1024,
      growth: STORAGE_QUOTA_GB.GROWTH * 1024 * 1024 * 1024,
      enterprise: -1, // Unlimited
    };

    return quotaMap[plan] || quotaMap.free;
  }

  /**
   * Calculate current storage usage for a user
   * Requirements: 13.9
   */
  private async calculateStorageUsage(userId: string): Promise<number> {
    // Check cache first
    const cacheKey = REDIS_KEY_PATTERNS.STORAGE_USAGE(userId);
    const cached = await this.redisService.get(cacheKey);

    if (cached) {
      return parseInt(cached, 10);
    }

    // Calculate from database
    const contents = await this.contentModel.find({
      userId: new Types.ObjectId(userId),
    });

    const totalSize = contents.reduce((sum, content) => sum + content.metadata.size, 0);

    // Cache for 1 hour
    await this.redisService.set(cacheKey, totalSize.toString(), REDIS_TTL.STORAGE_USAGE);

    return totalSize;
  }

  /**
   * Invalidate subscription cache
   */
  async invalidateCache(userId: string): Promise<void> {
    const cacheKey = REDIS_KEY_PATTERNS.SUBSCRIPTION(userId);
    await this.redisService.del(cacheKey);
    this.logger.debug(`Subscription cache invalidated for user ${userId}`);
  }

  /**
   * Invalidate storage usage cache
   */
  async invalidateStorageCache(userId: string): Promise<void> {
    const cacheKey = REDIS_KEY_PATTERNS.STORAGE_USAGE(userId);
    await this.redisService.del(cacheKey);
    this.logger.debug(`Storage usage cache invalidated for user ${userId}`);
  }

  /**
   * Format bytes to human-readable string
   */
  private formatBytes(bytes: number): string {
    if (bytes === -1) return 'Unlimited';
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Get storage usage statistics
   * Requirements: 13.9
   */
  async getStorageStats(userId: string): Promise<{
    usedBytes: number;
    quotaBytes: number;
    usedGB: number;
    quotaGB: number;
    percentageUsed: number;
    isUnlimited: boolean;
    remainingBytes: number;
    remainingGB: number;
  }> {
    const subscription = await this.getSubscription(userId);
    const usedBytes = await this.calculateStorageUsage(userId);
    const quotaBytes = this.getStorageQuotaBytes(subscription.plan);
    const isUnlimited = quotaBytes === -1;

    // Convert to GB
    const usedGB = usedBytes / (1024 * 1024 * 1024);
    const quotaGB = isUnlimited ? -1 : quotaBytes / (1024 * 1024 * 1024);

    // Calculate percentage
    const percentageUsed = isUnlimited ? 0 : Math.min(100, (usedBytes / quotaBytes) * 100);

    // Calculate remaining
    const remainingBytes = isUnlimited ? -1 : Math.max(0, quotaBytes - usedBytes);
    const remainingGB = isUnlimited ? -1 : remainingBytes / (1024 * 1024 * 1024);

    return {
      usedBytes,
      quotaBytes,
      usedGB: Math.round(usedGB * 100) / 100,
      quotaGB: Math.round(quotaGB * 100) / 100,
      percentageUsed: Math.round(percentageUsed * 100) / 100,
      isUnlimited,
      remainingBytes,
      remainingGB: Math.round(remainingGB * 100) / 100,
    };
  }

  /**
   * Check if user is near storage quota (80% threshold)
   * Requirements: 13.10
   */
  async isNearQuota(userId: string): Promise<{
    isNearQuota: boolean;
    percentageUsed: number;
    threshold: number;
  }> {
    const stats = await this.getStorageStats(userId);
    const threshold = 80;

    return {
      isNearQuota: !stats.isUnlimited && stats.percentageUsed >= threshold,
      percentageUsed: stats.percentageUsed,
      threshold,
    };
  }

  /**
   * Upgrade subscription tier
   * Requirements: 13.3 - Apply new features and quota immediately
   */
  async upgradeTier(userId: string, newPlan: SubscriptionTier): Promise<SubscriptionDocument> {
    const subscription = await this.getSubscription(userId);

    // Update plan
    subscription.plan = newPlan;

    // Update features based on new tier
    subscription.features = SUBSCRIPTION_FEATURES[newPlan];

    // Save changes
    await subscription.save();

    // Invalidate cache
    await this.invalidateCache(userId);

    this.logger.log(`User ${userId} upgraded to ${newPlan} tier`);

    return subscription;
  }

  /**
   * Downgrade subscription tier
   * Requirements: 13.4 - Maintain existing content but prevent new uploads exceeding new quota
   */
  async downgradeTier(userId: string, newPlan: SubscriptionTier): Promise<SubscriptionDocument> {
    const subscription = await this.getSubscription(userId);

    // Update plan
    subscription.plan = newPlan;

    // Update features based on new tier
    subscription.features = SUBSCRIPTION_FEATURES[newPlan];

    // Save changes
    await subscription.save();

    // Invalidate cache
    await this.invalidateCache(userId);

    // Check if current usage exceeds new quota
    const stats = await this.getStorageStats(userId);
    if (!stats.isUnlimited && stats.usedBytes > stats.quotaBytes) {
      this.logger.warn(
        `User ${userId} downgraded to ${newPlan} tier but exceeds quota: ` +
        `${this.formatBytes(stats.usedBytes)} / ${this.formatBytes(stats.quotaBytes)}. ` +
        `Existing content maintained, new uploads will be blocked.`,
      );
    }

    this.logger.log(`User ${userId} downgraded to ${newPlan} tier`);

    return subscription;
  }

  /**
   * Update storage usage in subscription document
   * Requirements: 13.9 - Update usage in real-time on uploads
   *
   * This method recalculates the total storage usage by summing all content file sizes
   * and updates the subscription document with the current usage statistics.
   */
  async updateStorageUsage(userId: string): Promise<void> {
    this.logger.debug(`Updating storage usage for user ${userId}`);

    // Calculate current storage usage from all content
    const contents = await this.contentModel.find({
      userId: new Types.ObjectId(userId),
    });

    // Sum all content file sizes (metadata.size is in bytes)
    const totalSizeBytes = contents.reduce((sum, content) => sum + content.metadata.size, 0);
    const totalSizeGB = totalSizeBytes / (1024 * 1024 * 1024);

    // Count videos
    const videoCount = contents.filter(c => c.type === 'video').length;

    // Update subscription usage
    const subscription = await this.subscriptionModel.findOne({
      userId: new Types.ObjectId(userId),
    });

    if (subscription) {
      subscription.usage.storageUsedGB = Math.round(totalSizeGB * 100) / 100; // Round to 2 decimal places
      subscription.usage.videoCount = videoCount;
      await subscription.save();

      this.logger.log(
        `Storage usage updated for user ${userId}: ${subscription.usage.storageUsedGB} GB ` +
        `(${videoCount} videos, ${contents.length} total items)`,
      );
    } else {
      this.logger.warn(`Subscription not found for user ${userId}, cannot update usage`);
    }

    // Invalidate caches to ensure fresh data on next read
    await this.invalidateCache(userId);
    await this.invalidateStorageCache(userId);
  }

  /**
   * Get current storage usage and quota information
   * Requirements: 13.9 - Calculate percentage of quota used
   *
   * Returns comprehensive storage information including usage, quota, and percentage.
   */
  async getStorageUsageInfo(userId: string): Promise<{
    usedBytes: number;
    usedGB: number;
    quotaBytes: number;
    quotaGB: number;
    percentageUsed: number;
    isUnlimited: boolean;
    remainingBytes: number;
    remainingGB: number;
    plan: string;
  }> {
    const subscription = await this.getSubscription(userId);
    const stats = await this.getStorageStats(userId);

    return {
      ...stats,
      plan: subscription.plan,
    };
  }

  /**
   * Calculate storage overage in GB
   * Requirements: 14.1 - Calculate overage in GB when quota exceeded
   *
   * Returns the amount of storage used beyond the quota, or 0 if within quota.
   * Unlimited plans always return 0 overage.
   */
  async calculateOverage(userId: string): Promise<number> {
    const stats = await this.getStorageStats(userId);

    // Unlimited plans have no overage
    if (stats.isUnlimited) {
      return 0;
    }

    // Calculate overage in GB
    const overageGB = Math.max(0, stats.usedGB - stats.quotaGB);

    this.logger.debug(
      `Storage overage for user ${userId}: ${overageGB} GB ` +
      `(used: ${stats.usedGB} GB, quota: ${stats.quotaGB} GB)`,
    );

    return Math.round(overageGB * 100) / 100; // Round to 2 decimal places
  }

  /**
   * Calculate overage charges in IRR
   * Requirements: 14.2 - Charge 60,000 IRR per GB per month
   *
   * Returns the billing charge for storage overage at 60,000 IRR per GB.
   */
  async calculateOverageCharges(userId: string): Promise<number> {
    const overageGB = await this.calculateOverage(userId);

    // Charge rate: 60,000 IRR per GB per month
    const OVERAGE_RATE_PER_GB = 60000;
    const charges = overageGB * OVERAGE_RATE_PER_GB;

    this.logger.debug(
      `Overage charges for user ${userId}: ${charges} IRR ` +
      `(${overageGB} GB × ${OVERAGE_RATE_PER_GB} IRR/GB)`,
    );

    return Math.round(charges); // Round to nearest IRR
  }

  /**
   * Get comprehensive overage information for display
   * Requirements: 14.3 - Display overage charges before billing
   *
   * Returns all overage details including usage, overage amount, and charges.
   */
  async getOverageInfo(userId: string): Promise<{
    hasOverage: boolean;
    overageGB: number;
    charges: number;
    usedGB: number;
    quotaGB: number;
    plan: string;
    isUnlimited: boolean;
    ratePerGB: number;
  }> {
    const subscription = await this.getSubscription(userId);
    const stats = await this.getStorageStats(userId);
    const overageGB = await this.calculateOverage(userId);
    const charges = await this.calculateOverageCharges(userId);

    const OVERAGE_RATE_PER_GB = 60000;

    return {
      hasOverage: overageGB > 0,
      overageGB,
      charges,
      usedGB: stats.usedGB,
      quotaGB: stats.quotaGB,
      plan: subscription.plan,
      isUnlimited: stats.isUnlimited,
      ratePerGB: OVERAGE_RATE_PER_GB,
    };
  }
}
