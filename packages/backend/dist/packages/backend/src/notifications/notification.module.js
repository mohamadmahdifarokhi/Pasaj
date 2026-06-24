"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const notification_service_1 = require("./notification.service");
const push_subscription_schema_1 = require("./schemas/push-subscription.schema");
const user_schema_1 = require("../schemas/user.schema");
const email_module_1 = require("../email/email.module");
let NotificationModule = class NotificationModule {
};
exports.NotificationModule = NotificationModule;
exports.NotificationModule = NotificationModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: push_subscription_schema_1.PushSubscription.name, schema: push_subscription_schema_1.PushSubscriptionSchema },
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
            ]),
            email_module_1.EmailModule,
        ],
        controllers: [],
        providers: [notification_service_1.NotificationService],
        exports: [notification_service_1.NotificationService],
    })
], NotificationModule);
//# sourceMappingURL=notification.module.js.map