"use strict";
var ApiKeyAuthGuard_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiKeyAuthGuard = exports.IS_PUBLIC_API = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const api_keys_service_1 = require("./api-keys.service");
const api_key_rate_limit_service_1 = require("./api-key-rate-limit.service");
const subscription_service_1 = require("../subscription/subscription.service");
exports.IS_PUBLIC_API = 'isPublicApi';
let ApiKeyAuthGuard = ApiKeyAuthGuard_1 = class ApiKeyAuthGuard {
    apiKeysService;
    rateLimitService;
    subscriptionService;
    logger = new common_1.Logger(ApiKeyAuthGuard_1.name);
    constructor(apiKeysService, rateLimitService, subscriptionService) {
        this.apiKeysService = apiKeysService;
        this.rateLimitService = rateLimitService;
        this.subscriptionService = subscriptionService;
    }
    async canActivate(context) {
        const request = context.switchToHttp().getRequest();
        const response = context.switchToHttp().getResponse();
        const authHeader = request.headers['authorization'];
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new common_1.UnauthorizedException('کلید API معتبر نیست. هدر Authorization با فرمت "Bearer <api-key>" الزامی است');
        }
        const rawKey = authHeader.substring('Bearer '.length).trim();
        if (!rawKey) {
            throw new common_1.UnauthorizedException('کلید API خالی است');
        }
        const userId = await this.apiKeysService.validateApiKey(rawKey);
        if (!userId) {
            throw new common_1.UnauthorizedException('کلید API نامعتبر یا لغو شده است');
        }
        const hasApiAccess = await this.subscriptionService.checkFeatureAccess(userId, 'apiAccess');
        if (!hasApiAccess) {
            throw new common_1.ForbiddenException('دسترسی به API فقط برای کاربران Enterprise در دسترس است');
        }
        const rateLimitResult = await this.rateLimitService.checkRateLimit(rawKey);
        response.setHeader('X-RateLimit-Limit', String(api_key_rate_limit_service_1.ApiKeyRateLimitService.LIMIT));
        response.setHeader('X-RateLimit-Remaining', String(rateLimitResult.remaining));
        response.setHeader('X-RateLimit-Reset', String(rateLimitResult.resetAt));
        if (!rateLimitResult.allowed) {
            response.setHeader('Retry-After', String(rateLimitResult.retryAfter));
            throw new common_1.ForbiddenException({
                statusCode: 429,
                message: 'محدودیت تعداد درخواست‌ها. لطفاً بعداً دوباره امتحان کنید',
                retryAfter: rateLimitResult.retryAfter,
            });
        }
        request.apiUserId = userId;
        request.apiKey = rawKey;
        this.logger.debug(`API key validated for user ${userId}, ${rateLimitResult.remaining} requests remaining`);
        return true;
    }
};
exports.ApiKeyAuthGuard = ApiKeyAuthGuard;
exports.ApiKeyAuthGuard = ApiKeyAuthGuard = ApiKeyAuthGuard_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [api_keys_service_1.ApiKeysService,
        api_key_rate_limit_service_1.ApiKeyRateLimitService,
        subscription_service_1.SubscriptionService])
], ApiKeyAuthGuard);
//# sourceMappingURL=api-key-auth.guard.js.map