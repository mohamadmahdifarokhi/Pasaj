import { Controller, Get, Post, Body, UseGuards, Request, Logger, BadRequestException } from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SubscriptionTier } from '@pasaj/shared';

/**
 * Subscription Controller
 * Handles subscription management endpoints
 * Requirements: 13.2, 13.3, 13.4, 13.9
 */
@Controller('api/subscription')
@UseGuards(JwtAuthGuard)
export class SubscriptionController {
  private readonly logger = new Logger(SubscriptionController.name);

  constructor(private readonly subscriptionService: SubscriptionService) {}

  /**
   * Get current subscription details
   * Requirements: 13.2
   */
  @Get()
  async getSubscription(@Request() req: any) {
    const userId = req.user.userId || req.user.id;
    const subscription = await this.subscriptionService.getSubscription(userId);

    return {
      plan: subscription.plan,
      status: subscription.status,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      autoRenew: subscription.autoRenew,
      features: subscription.features,
    };
  }

  /**
   * Get storage usage statistics
   * Requirements: 13.9
   */
  @Get('storage')
  async getStorageStats(@Request() req: any) {
    const userId = req.user.userId || req.user.id;
    const stats = await this.subscriptionService.getStorageStats(userId);

    return stats;
  }

  /**
   * Check if near storage quota
   * Requirements: 13.10
   */
  @Get('storage/warning')
  async checkStorageWarning(@Request() req: any) {
    const userId = req.user.userId || req.user.id;
    const warning = await this.subscriptionService.isNearQuota(userId);

    return warning;
  }

  /**
   * Get storage overage information and charges
   * Requirements: 14.1, 14.2, 14.3
   */
  @Get('storage/overage')
  async getOverageInfo(@Request() req: any) {
    const userId = req.user.userId || req.user.id;
    const overageInfo = await this.subscriptionService.getOverageInfo(userId);

    return overageInfo;
  }

  /**
   * Upgrade subscription tier
   * Requirements: 13.3 - Apply new features and quota immediately
   */
  @Post('upgrade')
  async upgradeTier(
    @Request() req: any,
    @Body('plan') plan: SubscriptionTier,
  ) {
    const userId = req.user.userId || req.user.id;

    // Validate plan parameter
    if (!plan) {
      throw new BadRequestException('Plan parameter is required');
    }

    const validPlans: SubscriptionTier[] = ['free', 'starter', 'growth', 'enterprise'];
    if (!validPlans.includes(plan)) {
      throw new BadRequestException(`Invalid plan. Must be one of: ${validPlans.join(', ')}`);
    }

    // Get current subscription to validate upgrade
    const currentSubscription = await this.subscriptionService.getSubscription(userId);
    const tierOrder = { free: 0, starter: 1, growth: 2, enterprise: 3 };

    if (tierOrder[plan] <= tierOrder[currentSubscription.plan as SubscriptionTier]) {
      throw new BadRequestException(
        `Cannot upgrade to ${plan}. Current plan ${currentSubscription.plan} is equal or higher.`
      );
    }

    this.logger.log(`User ${userId} requesting upgrade from ${currentSubscription.plan} to ${plan}`);

    const subscription = await this.subscriptionService.upgradeTier(userId, plan);

    return {
      success: true,
      message: `Successfully upgraded to ${plan} tier. New features and quota applied immediately.`,
      plan: subscription.plan,
      features: subscription.features,
    };
  }

  /**
   * Downgrade subscription tier
   * Requirements: 13.4 - Maintain existing content but prevent new uploads exceeding new quota
   */
  @Post('downgrade')
  async downgradeTier(
    @Request() req: any,
    @Body('plan') plan: SubscriptionTier,
  ) {
    const userId = req.user.userId || req.user.id;

    // Validate plan parameter
    if (!plan) {
      throw new BadRequestException('Plan parameter is required');
    }

    const validPlans: SubscriptionTier[] = ['free', 'starter', 'growth', 'enterprise'];
    if (!validPlans.includes(plan)) {
      throw new BadRequestException(`Invalid plan. Must be one of: ${validPlans.join(', ')}`);
    }

    // Get current subscription to validate downgrade
    const currentSubscription = await this.subscriptionService.getSubscription(userId);
    const tierOrder = { free: 0, starter: 1, growth: 2, enterprise: 3 };

    if (tierOrder[plan] >= tierOrder[currentSubscription.plan as SubscriptionTier]) {
      throw new BadRequestException(
        `Cannot downgrade to ${plan}. Current plan ${currentSubscription.plan} is equal or lower.`
      );
    }

    this.logger.log(`User ${userId} requesting downgrade from ${currentSubscription.plan} to ${plan}`);

    const subscription = await this.subscriptionService.downgradeTier(userId, plan);

    // Check if user exceeds new quota
    const stats = await this.subscriptionService.getStorageStats(userId);
    const exceedsQuota = !stats.isUnlimited && stats.usedBytes > stats.quotaBytes;

    return {
      success: true,
      message: exceedsQuota
        ? `Downgraded to ${plan} tier. Your existing content is maintained, but you cannot upload new content until you free up space or upgrade.`
        : `Successfully downgraded to ${plan} tier`,
      plan: subscription.plan,
      features: subscription.features,
      exceedsQuota,
      storageStats: exceedsQuota ? stats : undefined,
    };
  }
}
