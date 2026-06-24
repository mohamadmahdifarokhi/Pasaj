import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { MonitoringService } from './monitoring.service';
import { MonitoringController } from './monitoring.controller';
import { MetricsController } from './metrics.controller';
import { CdnMonitorController } from './cdn-monitor.controller';
import { ResponseTimeInterceptor } from './response-time.interceptor';
import { PrometheusHttpInterceptor } from './prometheus-http.interceptor';
import { PrometheusMetricsService } from './prometheus-metrics.service';
import { DbQueryMonitorService } from './db-query-monitor.service';
import { CdnMonitorService } from './cdn-monitor.service';
import { SlowRequestMiddleware } from './slow-request.middleware';
import { RedisModule } from '../redis';
import cdnConfig from '../config/cdn.config';
import { ScheduleModule } from '../utils/safe-require';

// eslint-disable-next-line @typescript-eslint/no-require-imports

/**
 * Monitoring module providing application-level performance monitoring.
 *
 * Requirement 23.1: Monitor API response times with 1-minute granularity.
 * Requirement 23.2: Monitor database query performance and log slow queries exceeding 1 second.
 * Requirement 23.3: Monitor CDN cache hit rates and bandwidth usage.
 *
 * Integrates with Prometheus for metrics collection and Grafana for visualization.
 * Exposes /api/metrics endpoint for Prometheus scraping.
 */
@Module({
  imports: [RedisModule, ConfigModule.forFeature(cdnConfig), ScheduleModule.forRoot()],
  controllers: [MonitoringController, MetricsController, CdnMonitorController],
  providers: [
    MonitoringService,
    PrometheusMetricsService,
    DbQueryMonitorService,
    CdnMonitorService,
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseTimeInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: PrometheusHttpInterceptor,
    },
  ],
  exports: [MonitoringService, PrometheusMetricsService, DbQueryMonitorService, CdnMonitorService],
})
export class MonitoringModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(SlowRequestMiddleware).forRoutes('*');
  }
}
