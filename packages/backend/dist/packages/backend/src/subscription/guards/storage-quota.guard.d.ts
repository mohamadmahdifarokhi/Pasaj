import { CanActivate, ExecutionContext } from '@nestjs/common';
import { SubscriptionService } from '../subscription.service';
export declare class StorageQuotaGuard implements CanActivate {
    private readonly subscriptionService;
    constructor(subscriptionService: SubscriptionService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
//# sourceMappingURL=storage-quota.guard.d.ts.map