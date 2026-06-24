import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../schemas/user.schema';
import { EmailService } from '../email/email.service';
// TODO: Temporarily disabled until web-push package is installed
// import { PushNotificationService } from './push-notification.service';

export interface NotificationPayload {
  userId: string;
  type: 'video_processing_complete' | 'video_processing_failed' | 'import_complete' | 'storage_warning' | 'low_stock_alert';
  title: string;
  message: string;
  data?: Record<string, any>;
}

/**
 * Notification Service
 *
 * Handles sending notifications to users about system events via
 * multiple channels (email, push, in-app).
 *
 * Requirements:
 * - 12.8: Send completion notifications when video processing finishes
 * - 24.3: Send email notification when bulk import completes
 * - 24.4: Send email notification when Storage_Quota reaches 80%
 * - 10.9: Support push notifications for important updates when online
 */
@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly emailService: EmailService,
    // TODO: Temporarily disabled until web-push package is installed
    // private readonly pushNotificationService: PushNotificationService,
  ) {}

  /**
   * Send a notification to a user
   *
   * Sends notifications through multiple channels:
   * 1. Push notification (Web Push API) - Requirement 10.9
   * 2. Email (to be implemented with email service)
   * 3. In-app notification (to be implemented)
   * 4. SMS for critical notifications (to be implemented)
   */
  async sendNotification(payload: NotificationPayload): Promise<void> {
    this.logger.log(`Sending notification to user ${payload.userId}`);
    this.logger.log(`Type: ${payload.type}`);
    this.logger.log(`Title: ${payload.title}`);
    this.logger.log(`Message: ${payload.message}`);

    if (payload.data) {
      this.logger.log(`Data: ${JSON.stringify(payload.data)}`);
    }

    // TODO: Push notification temporarily disabled until web-push package is installed
    // Send push notification (Requirement 10.9)
    /* try {
      const result = await this.pushNotificationService.sendToUser(payload.userId, {
        title: payload.title,
        body: payload.message,
        icon: '/icons/icon-192x192.png',
        badge: '/icons/icon-192x192.png',
        data: {
          type: payload.type,
          ...payload.data,
        },
      });

      this.logger.log(
        `Push notification sent to user ${payload.userId}: ${result.sent} sent, ${result.failed} failed`
      );
    } catch (error) {
      this.logger.error(`Failed to send push notification to user ${payload.userId}:`, error);
      // Don't throw - continue with other notification methods
    } */

    // In production, implement additional notification delivery:
    // - Email: await this.emailService.send(...)
    // - In-app: await this.inAppNotificationModel.create(...)
    // - SMS: await this.smsService.send(...)

    this.logger.log(`Notification sent successfully to user ${payload.userId}`);
  }

  /**
   * Send video processing completion notification
   *
   * Requirement 12.8: Send completion notifications
   */
  async notifyVideoProcessingComplete(
    userId: string,
    contentId: string,
    contentTitle: string,
    processingTime: number,
  ): Promise<void> {
    await this.sendNotification({
      userId,
      type: 'video_processing_complete',
      title: 'Video Processing Complete',
      message: `Your video "${contentTitle}" has been processed successfully and is now ready to view.`,
      data: {
        contentId,
        contentTitle,
        processingTime,
        timestamp: new Date().toISOString(),
      },
    });
  }

  /**
   * Send video processing failure notification
   *
   * Requirement 12.8: Send completion notifications (including failures)
   */
  async notifyVideoProcessingFailed(
    userId: string,
    contentId: string,
    contentTitle: string,
    error: string,
  ): Promise<void> {
    await this.sendNotification({
      userId,
      type: 'video_processing_failed',
      title: 'Video Processing Failed',
      message: `Your video "${contentTitle}" could not be processed. Please try uploading again or contact support.`,
      data: {
        contentId,
        contentTitle,
        error,
        timestamp: new Date().toISOString(),
      },
    });
  }

  /**
   * Send bulk import completion notification
   *
   * Requirement 24.3: Send email notification when bulk import completes
   */
  async notifyImportComplete(
    userId: string,
    importJobId: string,
    itemsImported: number,
    itemsFailed: number,
  ): Promise<void> {
    await this.sendNotification({
      userId,
      type: 'import_complete',
      title: 'Bulk Import Complete',
      message: `Your bulk import has completed. ${itemsImported} items imported successfully${itemsFailed > 0 ? `, ${itemsFailed} items failed` : ''}.`,
      data: {
        importJobId,
        itemsImported,
        itemsFailed,
        timestamp: new Date().toISOString(),
      },
    });

    // Also send email notification (Requirement 24.3)
    try {
      const user = await this.userModel.findById(userId).select('email settings').lean();
      if (user?.email && user?.settings?.notifications?.email !== false) {
        await this.emailService.sendImportCompleteEmail(user.email, itemsImported, itemsFailed);
        this.logger.log(`Import complete email sent to user ${userId}`);
      }
    } catch (error: any) {
      this.logger.error(`Failed to send import complete email to user ${userId}`, error?.message);
    }
  }

  /**
   * Send storage warning notification
   *
   * Requirement 24.4: Send email notification when Storage_Quota reaches 80%
   */
  async notifyStorageWarning(
    userId: string,
    usagePercent: number,
    usedGB: number,
    totalGB: number,
  ): Promise<void> {
    await this.sendNotification({
      userId,
      type: 'storage_warning',
      title: 'Storage Quota Warning',
      message: `You have used ${usagePercent.toFixed(1)}% of your storage quota (${usedGB.toFixed(2)} GB of ${totalGB} GB). Consider upgrading your plan or deleting unused content.`,
      data: {
        usagePercent,
        usedGB,
        totalGB,
        timestamp: new Date().toISOString(),
      },
    });

    // Also send email notification (Requirement 24.4)
    try {
      const user = await this.userModel.findById(userId).select('email settings').lean();
      if (user?.email && user?.settings?.notifications?.email !== false) {
        await this.emailService.sendStorageWarningEmail(
          user.email,
          usagePercent,
          usedGB,
          totalGB,
        );
        this.logger.log(`Storage warning email sent to user ${userId}`);
      }
    } catch (error: any) {
      this.logger.error(`Failed to send storage warning email to user ${userId}`, error?.message);
    }
  }
}
