declare const _default: (() => {
    host: string;
    port: number;
    password: string;
    db: number;
    retryStrategy: (times: number) => number;
    maxRetriesPerRequest: number;
    enableReadyCheck: boolean;
    enableOfflineQueue: boolean;
    connectTimeout: number;
    lazyConnect: boolean;
}) & import("@nestjs/config").ConfigFactoryKeyHost<{
    host: string;
    port: number;
    password: string;
    db: number;
    retryStrategy: (times: number) => number;
    maxRetriesPerRequest: number;
    enableReadyCheck: boolean;
    enableOfflineQueue: boolean;
    connectTimeout: number;
    lazyConnect: boolean;
}>;
export default _default;
//# sourceMappingURL=redis.config.d.ts.map