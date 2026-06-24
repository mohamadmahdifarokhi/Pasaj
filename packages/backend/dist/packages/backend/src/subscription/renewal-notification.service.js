"use strict";
var RenewalNotificationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.RenewalNotificationService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const safe_require_1 = require("../utils/safe-require");
const subscription_schema_1 = require("../schemas/subscription.schema");
const user_schema_1 = require("../schemas/user.schema");
const email_service_1 = require("../email/email.service");
const redis_service_1 = require("../redis/redis.service");
let RenewalNotificationService = RenewalNotificationService_1 = class RenewalNotificationService {
    subscriptionModel;
    userModel;
    emailService;
    redisService;
    logger = new common_1.Logger(RenewalNotificationService_1.name);
    PLAN_PRICES = {
        free: 0,
        starter: 5_000_000,
        growth: 12_000_000,
        enterprise: 30_000_000,
    };
    PLAN_NAMES = {
        free: 'رایگان',
        starter: 'استارتر',
        growth: 'رشد',
        enterprise: 'سازمانی',
    };
    NOTIFY_DAYS_BEFORE = 7;
    constructor(subscriptionModel, userModel, emailService, redisService) {
        this.subscriptionModel = subscriptionModel;
        this.userModel = userModel;
        this.emailService = emailService;
        this.redisService = redisService;
    }
    async checkUpcomingRenewals() {
        this.logger.log('Checking upcoming subscription renewals…');
        const stats = await this.notifyUpcomingRenewals();
        this.logger.log(`Renewal check complete: ${stats.checked} subscriptions checked, ` +
            `${stats.notified} emails sent, ${stats.skipped} skipped, ${stats.errors} errors`);
    }
    async notifyUpcomingRenewals() {
        const now = new Date();
        const threshold = new Date(now.getTime() + this.NOTIFY_DAYS_BEFORE * 24 * 60 * 60 * 1000);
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
                await this.emailService.sendSubscriptionRenewalEmail(user.email, planName, renewalDate, amount);
                await this.redisService.set(cacheKey, '1', 24 * 60 * 60);
                notified++;
                this.logger.log(`Renewal reminder sent to user ${userId} for plan ${sub.plan}`);
            }
            catch (error) {
                errors++;
                this.logger.error(`Failed to send renewal reminder for subscription ${sub._id}`, error?.message);
            }
        }
        return {
            checked: subscriptions.length,
            notified,
            skipped,
            errors,
        };
    }
    formatPersianDate(date) {
        return date.toLocaleDateString('fa-IR', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    }
};
exports.RenewalNotificationService = RenewalNotificationService;
tslib_1.__decorate([
    (0, safe_require_1.Cron)('0 9 * * *'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], RenewalNotificationService.prototype, "checkUpcomingRenewals", null);
exports.RenewalNotificationService = RenewalNotificationService = RenewalNotificationService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(subscription_schema_1.Subscription.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        email_service_1.EmailService,
        redis_service_1.RedisService])
], RenewalNotificationService);
//# sourceMappingURL=renewal-notification.service.js.map