import { RedisService } from './redis';
export declare class HealthController {
    private readonly redisService;
    constructor(redisService: RedisService);
    check(): {
        status: string;
        timestamp: string;
        service: string;
        redis: string;
    };
}
//# sourceMappingURL=health.controller.d.ts.map