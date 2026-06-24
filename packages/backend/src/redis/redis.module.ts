import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RedisService } from './redis.service';
import redisConfig from '../config/redis.config';

// Queue names as constants
export const QUEUE_NAMES = {
  UPLOAD_PROCESSING: 'upload-processing',
  VIDEO_COMPRESSION: 'video-compression',
  CONTENT_REPLICATION: 'content-replication',
} as const;

@Global()
@Module({
  imports: [
    ConfigModule.forFeature(redisConfig),
  ],
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
