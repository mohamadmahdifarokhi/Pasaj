import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Cron } from '../utils/safe-require';
import { Subscription, SubscriptionDocument } from '../schemas/subscription.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { EmailService } from '../email/email.service';
import { RedisService } from '../redis/redis.service';

/**
 * RenewalNotificationService
 *
 * Sends subscription renewal reminder emails 7 days before the renewal date.
 *
 * Requirements: 24.6 – Send email notification when subscription renewal is due
 */
@Injectable()
export class RenewalNotificationService {
  private readonly logger = new Logger(RenewalNotificationService.name);

  /** Plan prices in IRR */
  private readonly PLAN_PRICES: Record<string, number> = {
    free: 0,
    starter: 5_000_000,
    growth: 12_000_000,
    enterprise: 30_000_000,
  };

  /** Persian plan display names */
  private readonly PLAN_NAMES: Record<string, string> = {
    free: 'رایگان',
    starter: 'استارتر',
    growth: 'رشد',
    enterprise: 'سازمانی',
  };

  /** Notify 7 days before renewal */
  private readonly NOTIFY_DAYS_BEFORE = 7;

  constructor(
    @InjectModel(Subscription.name)
    private readonly subscriptionModel: Model<SubscriptionDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly emailService: EmailService,
    private readonly redisService: RedisService,
  ) {}

  /**
   * Daily cron job at 9 AM Iran time to check for upcoming renewals.
   * Requirements: 24.6
   */
  @Cron('0 9 * * *')
  async checkUpcomingRenewals(): Promise<void> {
    this.logger.log('Checking upcoming subscription renewals…');
    const stats = await this.notifyUpcomingRenewals();
    this.logger.log(
      `Renewal check complete: ${stats.checked} subscriptions checked, ` +
        `${stats.notified} emails sent, ${stats.skipped} skipped, ${stats.errors} errors`,
    );
  }

  /**
   * Find all active subscriptions renewing within NOTIFY_DAYS_BEFORE days
   * and send reminder emails.
   */
  async notifyUpcomingRenewals(): Promise<{
    checked: number;
    notified: number;
    skipped: number;
    errors: number;
  }> {
    const now = new Date();
    const threshold = new Date(
      now.getTime() + this.NOTIFY_DAYS_BEFORE * 24 * 60 * 60 * 1000,
    );

    // Only paid, auto-renewing plans
    const subscriptions = await this.subscriptionModel
      .find({
        plan: { $ne: 'free' },
        status: 'active',
        autoRenew: true,
        currentPeriodEnd: { $lte: threshold, $gte: now },
      })
      .lean();

    let notified = 0;
    let skipped = 0;
    let errors = 0;

    for (const sub of subscriptions) {
      try {
        const userId = sub.userId.toString();
        const cacheKey = `renewal_notif:${userId}:${sub.currentPeriodEnd.toISOString().slice(0, 10)}`;

        // Skip if already notified today
        const alreadyNotified = await this.redisService.get(cacheKey);
        if (alreadyNotified) {
          skipped++;
          continue;
        }

        const user = await this.userModel
          .findById(sub.userId)
          .select('email settings')
          .lean();

        if (!user?.email || user?.settings?.notifications?.email === false) {
          skipped++;
          continue;
        }

        const renewalDate = this.formatPersianDate(sub.currentPeriodEnd);
        const planName = this.PLAN_NAMES[sub.plan] ?? sub.plan;
        const amount = this.PLAN_PRICES[sub.plan] ?? 0;

        await this.emailService.sendSubscriptionRenewalEmail(
          user.email,
          planName,
          renewalDate,
          amount,
        );

        // Cache for 24 hours to avoid duplicate sends
        await this.redisService.set(cacheKey, '1', 24 * 60 * 60);

        notified++;
        this.logger.log(`Renewal reminder sent to user ${userId} for plan ${sub.plan}`);
      } catch (error: any) {
        errors++;
        this.logger.error(
          `Failed to send renewal reminder for subscription ${sub._id}`,
          error?.message,
        );
      }
    }

    return {
      checked: subscriptions.length,
      notified,
      skipped,
      errors,
    };
  }

  /**
   * Format a JS Date as a Jalali (Persian) date string.
   * We use a simple approximation here; production would use a Jalali library.
   */
  private formatPersianDate(date: Date): string {
    return date.toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
}
