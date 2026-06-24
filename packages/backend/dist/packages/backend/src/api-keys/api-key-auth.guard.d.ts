import { CanActivate, ExecutionContext } from '@nestjs/common';
import { ApiKeysService } from './api-keys.service';
import { ApiKeyRateLimitService } from './api-key-rate-limit.service';
import { SubscriptionService } from '../subscription/subscription.service';
export declare const IS_PUBLIC_API = "isPublicApi";
export declare class ApiKeyAuthGuard implements CanActivate {
    private readonly apiKeysService;
    private readonly rateLimitService;
    private readonly subscriptionService;
    private readonly logger;
    constructor(apiKeysService: ApiKeysService, rateLimitService: ApiKeyRateLimitService, subscriptionService: SubscriptionService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
//# sourceMappingURL=api-key-auth.guard.d.ts.map