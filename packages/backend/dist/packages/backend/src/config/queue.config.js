"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getQueueConfig = void 0;
const getQueueConfig = (configService) => ({
    redis: {
        host: configService.get('redis.host'),
        port: configService.get('redis.port'),
        password: configService.get('redis.password'),
        db: configService.get('redis.db'),
        retryStrategy: configService.get('redis.retryStrategy'),
        maxRetriesPerRequest: configService.get('redis.maxRetriesPerRequest'),
        enableReadyCheck: configService.get('redis.enableReadyCheck'),
        enableOfflineQueue: configService.get('redis.enableOfflineQueue'),
        connectTimeout: configService.get('redis.connectTimeout'),
    },
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 2000,
        },
        removeOnComplete: 100,
        removeOnFail: 500,
    },
});
exports.getQueueConfig = getQueueConfig;
//# sourceMappingURL=queue.config.js.map