import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Subscription, SubscriptionDocument } from '../schemas/subscription.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { SubscriptionService } from './subscription.service';
import { NotificationService } from '../notifications/notification.service';
import { RedisService, REDIS_KEY_PATTERNS, REDIS_TTL } from '../redis/redis.service';

/**
 * Storage Quota Monitor Service
 *
 * Monitors storage usage and sends notifications when users reach 80% threshold
 *
 * Requirements:
 * - 13.10: Send notification when storage usage exceeds 80% of Storage_Quota
 */
@Injectable()
export class StorageQuotaMonitorService {
  private readonly logger = new Logger(StorageQuotaMonitorService.name);
  private readonly WARNING_THRESHOLD = 80; // 80% threshold

  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly subscriptionService: SubscriptionService,
    private readonly notificationService: NotificationService,
    private readonly redisService: RedisService,
  ) {}

  /**
   * Check storage quota for a specific user and send notification if needed
   * Requirements: 13.10
   */
  async checkUserStorageQuota(userId: string): Promise<{
    checked: boolean;
    isNearQuota: boolean;
    percentageUsed: number;
    notificationSent: boolean;
  }> {
    try {
      // Check if user has already been notified recently (within 24 hours)
      const notificationKey = REDIS_KEY_PATTERNS.STORAGE_WARNING_SENT(userId);
      const alreadyNotified = await this.redisService.get(notificationKey);

      if (alreadyNotified) {
        this.logger.debug(`User ${userId} already notified about storage quota in last 24 hours`);
        return {
          checked: true,
          isNearQuota: true,
          percentageUsed: parseFloat(alreadyNotified),
          notificationSent: false,
        };
      }

      // Check if user is near quota
      const quotaStatus = await this.subscriptionService.isNearQuota(userId);

      if (quotaStatus.isNearQuota) {
        // Get detailed storage stats for notification
        const stats = await this.subscriptionService.getStorageStats(userId);

        // Send notification
        await this.notificationService.notifyStorageWarning(
          userId,
          stats.percentageUsed,
          stats.usedGB,
          stats.quotaGB,
        );

        // Mark as notified (cache for 24 hours to avoid spam)
        await this.redisService.set(
          notificationKey,
          stats.percentageUsed.toString(),
          24 * 60 * 60, // 24 hours in seconds
        );

        this.logger.log(
          `Storage warning notification sent to user ${userId}: ` +
          `${stats.percentageUsed.toFixed(2)}% used (${stats.usedGB.toFixed(2)} GB / ${stats.quotaGB} GB)`,
        );

        return {
          checked: true,
          isNearQuota: true,
          percentageUsed: stats.percentageUsed,
          notificationSent: true,
        };
      }

      return {
        checked: true,
        isNearQuota: false,
        percentageUsed: quotaStatus.percentageUsed,
        notificationSent: false,
      };
    } catch (error) {
      this.logger.error(`Error checking storage quota for user ${userId}:`, error);
      return {
        checked: false,
        isNearQuota: false,
        percentageUsed: 0,
        notificationSent: false,
      };
    }
  }

  /**
   * Check storage quota for all active users
   * This can be called by a scheduled job (cron)
   * Requirements: 13.10
   */
  async checkAllUsersStorageQuota(): Promise<{
    totalChecked: number;
    usersNearQuota: number;
    notificationsSent: number;
    errors: number;
  }> {
    this.logger.log('Starting storage quota check for all users');

    const users = await this.userModel.find({}).select('_id').lean();

    let totalChecked = 0;
    let usersNearQuota = 0;
    let notificationsSent = 0;
    let errors = 0;

    for (const user of users) {
      const result = await this.checkUserStorageQuota(user._id.toString());

      if (result.checked) {
        totalChecked++;
        if (result.isNearQuota) {
          usersNearQuota++;
          if (result.notificationSent) {
            notificationsSent++;
          }
        }
      } else {
        errors++;
      }
    }

    this.logger.log(
      `Storage quota check completed: ${totalChecked} users checked, ` +
      `${usersNearQuota} near quota, ${notificationsSent} notifications sent, ${errors} errors`,
    );

    return {
      totalChecked,
      usersNearQuota,
      notificationsSent,
      errors,
    };
  }

  /**
   * Check storage quota after upload
   * This should be called after each successful upload
   * Requirements: 13.10
   */
  async checkStorageAfterUpload(userId: string): Promise<void> {
    this.logger.debug(`Checking storage quota after upload for user ${userId}`);
    await this.checkUserStorageQuota(userId);
  }

  /**
   * Clear notification flag for a user (for testing or manual reset)
   */
  async clearNotificationFlag(userId: string): Promise<void> {
    const notificationKey = REDIS_KEY_PATTERNS.STORAGE_WARNING_SENT(userId);
    await this.redisService.del(notificationKey);
    this.logger.debug(`Storage warning notification flag cleared for user ${userId}`);
  }
}
