import { Model } from 'mongoose';
import { UserDocument } from '../schemas/user.schema';
import { SubscriptionService } from './subscription.service';
import { NotificationService } from '../notifications/notification.service';
import { RedisService } from '../redis/redis.service';
export declare class StorageQuotaMonitorService {
    private readonly userModel;
    private readonly subscriptionService;
    private readonly notificationService;
    private readonly redisService;
    private readonly logger;
    private readonly WARNING_THRESHOLD;
    constructor(userModel: Model<UserDocument>, subscriptionService: SubscriptionService, notificationService: NotificationService, redisService: RedisService);
    checkUserStorageQuota(userId: string): Promise<{
        checked: boolean;
        isNearQuota: boolean;
        percentageUsed: number;
        notificationSent: boolean;
    }>;
    checkAllUsersStorageQuota(): Promise<{
        totalChecked: number;
        usersNearQuota: number;
        notificationsSent: number;
        errors: number;
    }>;
    checkStorageAfterUpload(userId: string): Promise<void>;
    clearNotificationFlag(userId: string): Promise<void>;
}
//# sourceMappingURL=storage-quota-monitor.service.d.ts.map