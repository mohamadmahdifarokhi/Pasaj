import { BullModuleOptions } from '@nestjs/bull';
import { ConfigService } from '@nestjs/config';

export const getQueueConfig = (
  configService: ConfigService,
): BullModuleOptions => ({
  redis: {
    host: configService.get<string>('redis.host'),
    port: configService.get<number>('redis.port'),
    password: configService.get<string>('redis.password'),
    db: configService.get<number>('redis.db'),
    retryStrategy: configService.get<(times: number) => number>(
      'redis.retryStrategy',
    ),
    maxRetriesPerRequest: configService.get<number>(
      'redis.maxRetriesPerRequest',
    ),
    enableReadyCheck: configService.get<boolean>('redis.enableReadyCheck'),
    enableOfflineQueue: configService.get<boolean>('redis.enableOfflineQueue'),
    connectTimeout: configService.get<number>('redis.connectTimeout'),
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
