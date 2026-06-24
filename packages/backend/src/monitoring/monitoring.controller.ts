import { Controller, Get, Query } from '@nestjs/common';
import { MonitoringService, EndpointStats } from './monitoring.service';

/**
 * Controller exposing performance monitoring endpoints.
 * Requirement 23.1: Monitor API response times with 1-minute granularity.
 * Requirement 23.5: Alert when API response time exceeds 2 seconds.
 */
@Controller('monitoring')
export class MonitoringController {
  constructor(private readonly monitoringService: MonitoringService) {}

  /**
   * Get response time statistics for all endpoints or a specific endpoint.
   * Returns data grouped by 1-minute buckets.
   * Requirement 23.1: Monitor API response times with 1-minute granularity.
   */
  @Get('response-times')
  async getResponseTimes(
    @Query('endpoint') endpoint?: string,
    @Query('minutes') minutes?: string,
  ): Promise<EndpointStats[]> {
    const fromMinutes = minutes ? parseInt(minutes, 10) : 60;
    return this.monitoringService.getResponseTimeStats(endpoint, fromMinutes);
  }

  /**
   * Get a summary of all active endpoints with their latest stats.
   */
  @Get('summary')
  async getSummary(): Promise<EndpointStats[]> {
    return this.monitoringService.getEndpointSummary();
  }

  /**
   * Get system-level metrics (uptime, memory, CPU).
   */
  @Get('system')
  async getSystemMetrics(): Promise<{
    uptime: number;
    memoryUsage: NodeJS.MemoryUsage;
    cpuUsage: NodeJS.CpuUsage;
    activeEndpoints: number;
  }> {
    return this.monitoringService.getSystemMetrics();
  }

  /**
   * Get error rate statistics across all endpoints.
   * Requirement 23.5: Track error rates.
   */
  @Get('error-rates')
  async getErrorRates(
    @Query('minutes') minutes?: string,
  ): Promise<
    Array<{
      endpoint: string;
      minuteBucket: string;
      errorCount: number;
      totalCount: number;
      errorRate: number;
    }>
  > {
    const fromMinutes = minutes ? parseInt(minutes, 10) : 60;
    const stats = await this.monitoringService.getResponseTimeStats(undefined, fromMinutes);

    return stats
      .filter((s) => s.errorCount > 0)
      .map((s) => ({
        endpoint: s.endpoint,
        minuteBucket: s.minuteBucket,
        errorCount: s.errorCount,
        totalCount: s.count,
        errorRate: s.errorRate,
      }));
  }

  /**
   * Get request count statistics.
   * Requirement 23.1: Track request counts.
   */
  @Get('request-counts')
  async getRequestCounts(
    @Query('minutes') minutes?: string,
  ): Promise<
    Array<{
      endpoint: string;
      minuteBucket: string;
      count: number;
      avgResponseTimeMs: number;
    }>
  > {
    const fromMinutes = minutes ? parseInt(minutes, 10) : 60;
    const stats = await this.monitoringService.getResponseTimeStats(undefined, fromMinutes);

    return stats.map((s) => ({
      endpoint: s.endpoint,
      minuteBucket: s.minuteBucket,
      count: s.count,
      avgResponseTimeMs: s.avgMs,
    }));
  }
}
