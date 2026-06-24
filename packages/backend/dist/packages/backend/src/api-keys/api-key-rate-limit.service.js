"use strict";
var ApiKeyRateLimitService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiKeyRateLimitService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const crypto = tslib_1.__importStar(require("crypto"));
const redis_service_1 = require("../redis/redis.service");
let ApiKeyRateLimitService = class ApiKeyRateLimitService {
    static { ApiKeyRateLimitService_1 = this; }
    redisService;
    logger = new common_1.Logger(ApiKeyRateLimitService_1.name);
    static LIMIT = 1000;
    static WINDOW_SECONDS = 3600;
    constructor(redisService) {
        this.redisService = redisService;
    }
    async checkRateLimit(rawKey) {
        const keyHash = crypto
            .createHash('sha256')
            .update(rawKey)
            .digest('hex')
            .substring(0, 16);
        const redisKey = `api_rl:${keyHash}`;
        try {
            const count = await this.redisService.incr(redisKey);
            if (count === 1) {
                await this.redisService.expire(redisKey, ApiKeyRateLimitService_1.WINDOW_SECONDS);
            }
            const ttlResult = await this.redisService.getClient().ttl(redisKey);
            const ttlSeconds = ttlResult > 0 ? ttlResult : ApiKeyRateLimitService_1.WINDOW_SECONDS;
            const resetAt = Math.floor(Date.now() / 1000) + ttlSeconds;
            const allowed = count <= ApiKeyRateLimitService_1.LIMIT;
            const remaining = Math.max(0, ApiKeyRateLimitService_1.LIMIT - count);
            if (!allowed) {
                this.logger.warn(`Rate limit exceeded for key hash ${keyHash}: ${count}/${ApiKeyRateLimitService_1.LIMIT}`);
            }
            return {
                allowed,
                remaining,
                resetAt,
                retryAfter: allowed ? 0 : ttlSeconds,
            };
        }
        catch (error) {
            this.logger.error('Rate limit check failed (Redis error), allowing request', error?.message);
            return {
                allowed: true,
                remaining: ApiKeyRateLimitService_1.LIMIT,
                resetAt: Math.floor(Date.now() / 1000) + ApiKeyRateLimitService_1.WINDOW_SECONDS,
                retryAfter: 0,
            };
        }
    }
    async getRateLimitStatus(rawKey) {
        const keyHash = crypto
            .createHash('sha256')
            .update(rawKey)
            .digest('hex')
            .substring(0, 16);
        const redisKey = `api_rl:${keyHash}`;
        try {
            const [countStr, ttlResult] = await Promise.all([
                this.redisService.get(redisKey),
                this.redisService.getClient().ttl(redisKey),
            ]);
            const count = countStr ? parseInt(countStr, 10) : 0;
            const ttlSeconds = ttlResult > 0 ? ttlResult : ApiKeyRateLimitService_1.WINDOW_SECONDS;
            const resetAt = Math.floor(Date.now() / 1000) + ttlSeconds;
            return {
                count,
                limit: ApiKeyRateLimitService_1.LIMIT,
                remaining: Math.max(0, ApiKeyRateLimitService_1.LIMIT - count),
                resetAt,
            };
        }
        catch (error) {
            this.logger.error('Failed to get rate limit status', error?.message);
            return {
                count: 0,
                limit: ApiKeyRateLimitService_1.LIMIT,
                remaining: ApiKeyRateLimitService_1.LIMIT,
                resetAt: Math.floor(Date.now() / 1000) + ApiKeyRateLimitService_1.WINDOW_SECONDS,
            };
        }
    }
    async resetRateLimit(rawKey) {
        const keyHash = crypto
            .createHash('sha256')
            .update(rawKey)
            .digest('hex')
            .substring(0, 16);
        await this.redisService.del(`api_rl:${keyHash}`);
    }
};
exports.ApiKeyRateLimitService = ApiKeyRateLimitService;
exports.ApiKeyRateLimitService = ApiKeyRateLimitService = ApiKeyRateLimitService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [redis_service_1.RedisService])
], ApiKeyRateLimitService);
//# sourceMappingURL=api-key-rate-limit.service.js.map