import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bull';
import { AnalyticsService } from './analytics.service';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsEventsProcessor } from './analytics-events.processor';
import { AnalyticsEvent, AnalyticsEventSchema } from '../schemas/analytics-event.schema';

/**
 * Analytics module providing event tracking and aggregated metrics.
 *
 * Architecture:
 * - Events are queued via BullMQ for non-blocking tracking
 * - Persisted to MongoDB with a 90-day TTL index
 * - Aggregated on-demand via MongoDB aggregation pipelines
 *
 * Requirements: 9.1–9.9
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AnalyticsEvent.name, schema: AnalyticsEventSchema },
    ]),
    BullModule.registerQueue({
      name: 'analytics-events',
    }),
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, AnalyticsEventsProcessor],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
