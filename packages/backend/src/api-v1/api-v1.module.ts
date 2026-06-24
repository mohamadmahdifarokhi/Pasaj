import { Module } from '@nestjs/common';
import { ApiV1ContentController } from './api-v1-content.controller';
import { ApiV1ProductsController } from './api-v1-products.controller';
import { ApiV1AnalyticsController } from './api-v1-analytics.controller';
import { ApiKeyAuthGuard } from '../api-keys/api-key-auth.guard';
import { ApiKeyRateLimitService } from '../api-keys/api-key-rate-limit.service';
import { ApiKeysModule } from '../api-keys/api-keys.module';
import { ContentModule } from '../content/content.module';
import { ProductsModule } from '../products/products.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import { RedisModule } from '../redis/redis.module';

/**
 * ApiV1Module
 *
 * Provides versioned REST API endpoints for Enterprise users (/api/v1/*).
 * All routes are protected by ApiKeyAuthGuard which:
 *   - Validates the Bearer API key
 *   - Enforces Enterprise tier requirement (Requirement 20.1)
 *   - Enforces 1000 req/hour rate limit (Requirement 20.4)
 *
 * Requirements: 20.1, 20.2, 20.4, 20.6, 20.7, 20.8, 20.10
 */
@Module({
  imports: [
    ApiKeysModule,
    ContentModule,
    ProductsModule,
    AnalyticsModule,
    SubscriptionModule,
    RedisModule,
  ],
  controllers: [
    ApiV1ContentController,
    ApiV1ProductsController,
    ApiV1AnalyticsController,
  ],
  providers: [ApiKeyAuthGuard, ApiKeyRateLimitService],
})
export class ApiV1Module {}
