import { Model } from 'mongoose';
import { SubscriptionDocument } from '../schemas/subscription.schema';
import { UserDocument } from '../schemas/user.schema';
import { EmailService } from '../email/email.service';
import { RedisService } from '../redis/redis.service';
export declare class RenewalNotificationService {
    private readonly subscriptionModel;
    private readonly userModel;
    private readonly emailService;
    private readonly redisService;
    private readonly logger;
    private readonly PLAN_PRICES;
    private readonly PLAN_NAMES;
    private readonly NOTIFY_DAYS_BEFORE;
    constructor(subscriptionModel: Model<SubscriptionDocument>, userModel: Model<UserDocument>, emailService: EmailService, redisService: RedisService);
    checkUpcomingRenewals(): Promise<void>;
    notifyUpcomingRenewals(): Promise<{
        checked: number;
        notified: number;
        skipped: number;
        errors: number;
    }>;
    private formatPersianDate;
}
//# sourceMappingURL=renewal-notification.service.d.ts.map