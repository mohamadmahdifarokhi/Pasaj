import { Injectable, CanActivate, ExecutionContext, ForbiddenException, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SubscriptionService } from '../subscription.service';
import { SubscriptionFeatures } from '@pasaj/shared';

/**
 * Metadata key for feature access requirements
 */
export const REQUIRES_FEATURE = 'requires_feature';

/**
 * Decorator to specify required feature for a route
 * Usage: @RequiresFeature('customDomain')
 */
export const RequiresFeature = (feature: keyof SubscriptionFeatures) =>
  SetMetadata(REQUIRES_FEATURE, feature);

/**
 * Guard to enforce feature access based on subscription tier
 * Requirements: 13.2, 13.3, 13.4
 */
@Injectable()
export class FeatureAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly subscriptionService: SubscriptionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Get required feature from route metadata
    const requiredFeature = this.reflector.get<keyof SubscriptionFeatures>(
      REQUIRES_FEATURE,
      context.getHandler(),
    );

    // If no feature requirement, allow access
    if (!requiredFeature) {
      return true;
    }

    // Get user from request
    const request = context.switchToHttp().getRequest();
    const userId = request.user?.userId || request.user?.id;

    if (!userId) {
      throw new ForbiddenException('User not authenticated');
    }

    // Check feature access
    const hasAccess = await this.subscriptionService.checkFeatureAccess(userId, requiredFeature);

    if (!hasAccess) {
      throw new ForbiddenException(
        `This feature requires a subscription tier that includes '${requiredFeature}'. Please upgrade your plan.`,
      );
    }

    return true;
  }
}
