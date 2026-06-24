import { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SubscriptionService } from '../subscription.service';
import { SubscriptionFeatures } from '@pasaj/shared';
export declare const REQUIRES_FEATURE = "requires_feature";
export declare const RequiresFeature: (feature: keyof SubscriptionFeatures) => import("@nestjs/common").CustomDecorator<string>;
export declare class FeatureAccessGuard implements CanActivate {
    private readonly reflector;
    private readonly subscriptionService;
    constructor(reflector: Reflector, subscriptionService: SubscriptionService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
//# sourceMappingURL=feature-access.guard.d.ts.map