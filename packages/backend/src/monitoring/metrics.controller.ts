import { Controller, Get, Res } from '@nestjs/common';
import { Response } from 'express';
import { PrometheusMetricsService } from './prometheus-metrics.service';

/**
 * Controller exposing the /metrics endpoint for Prometheus scraping.
 * Requirement 23.1: Monitor API response times with 1-minute granularity.
 * Requirement 23.2: Monitor database query performance.
 */
@Controller('metrics')
export class MetricsController {
  constructor(private readonly prometheusMetrics: PrometheusMetricsService) {}

  /**
   * Prometheus metrics endpoint.
   * Returns all collected metrics in Prometheus text exposition format.
   */
  @Get()
  async getMetrics(@Res() res: Response): Promise<void> {
    const metrics = await this.prometheusMetrics.getMetrics();
    res.set('Content-Type', this.prometheusMetrics.getContentType());
    res.end(metrics);
  }
}
