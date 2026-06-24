import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ApiKeysController } from './api-keys.controller';
import { ApiKeysService } from './api-keys.service';
import { ApiKeyRateLimitService } from './api-key-rate-limit.service';
import { ApiKey, ApiKeySchema } from '../schemas/api-key.schema';
import { AuthModule } from '../auth/auth.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: ApiKey.name, schema: ApiKeySchema }]),
    AuthModule,
    SubscriptionModule,
    RedisModule,
  ],
  controllers: [ApiKeysController],
  providers: [ApiKeysService, ApiKeyRateLimitService],
  exports: [ApiKeysService, ApiKeyRateLimitService],
})
export class ApiKeysModule {}
