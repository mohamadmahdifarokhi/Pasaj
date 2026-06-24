import { RedisService } from '../redis/redis.service';
export interface RateLimitResult {
    allowed: boolean;
    remaining: number;
    resetAt: number;
    retryAfter: number;
}
export declare class ApiKeyRateLimitService {
    private readonly redisService;
    private readonly logger;
    static readonly LIMIT = 1000;
    static readonly WINDOW_SECONDS = 3600;
    constructor(redisService: RedisService);
    checkRateLimit(rawKey: string): Promise<RateLimitResult>;
    getRateLimitStatus(rawKey: string): Promise<{
        count: number;
        limit: number;
        remaining: number;
        resetAt: number;
    }>;
    resetRateLimit(rawKey: string): Promise<void>;
}
//# sourceMappingURL=api-key-rate-limit.service.d.ts.map