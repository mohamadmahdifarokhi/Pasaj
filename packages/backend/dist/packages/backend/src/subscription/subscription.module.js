"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubscriptionModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const subscription_service_1 = require("./subscription.service");
const subscription_controller_1 = require("./subscription.controller");
const storage_quota_monitor_service_1 = require("./storage-quota-monitor.service");
const renewal_notification_service_1 = require("./renewal-notification.service");
const subscription_schema_1 = require("../schemas/subscription.schema");
const user_schema_1 = require("../schemas/user.schema");
const content_schema_1 = require("../schemas/content.schema");
const redis_module_1 = require("../redis/redis.module");
const notification_module_1 = require("../notifications/notification.module");
const email_module_1 = require("../email/email.module");
const safe_require_1 = require("../utils/safe-require");
let SubscriptionModule = class SubscriptionModule {
};
exports.SubscriptionModule = SubscriptionModule;
exports.SubscriptionModule = SubscriptionModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: subscription_schema_1.Subscription.name, schema: subscription_schema_1.SubscriptionSchema },
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
                { name: content_schema_1.Content.name, schema: content_schema_1.ContentSchema },
            ]),
            redis_module_1.RedisModule,
            notification_module_1.NotificationModule,
            email_module_1.EmailModule,
            safe_require_1.ScheduleModule.forRoot(),
        ],
        controllers: [subscription_controller_1.SubscriptionController],
        providers: [subscription_service_1.SubscriptionService, storage_quota_monitor_service_1.StorageQuotaMonitorService, renewal_notification_service_1.RenewalNotificationService],
        exports: [subscription_service_1.SubscriptionService, storage_quota_monitor_service_1.StorageQuotaMonitorService, renewal_notification_service_1.RenewalNotificationService],
    })
], SubscriptionModule);
//# sourceMappingURL=subscription.module.js.map