import { Controller, Get, Query } from '@nestjs/common';
import { CdnMonitorService, CdnMetricsSnapshot, CdnProvider } from './cdn-monitor.service';

/**
 * Controller exposing CDN monitoring endpoints.
 * Requirement 23.3: Monitor CDN cache hit rates and bandwidth usage.
 */
@Controller('monitoring/cdn')
export class CdnMonitorController {
  constructor(private readonly cdnMonitorService: CdnMonitorService) {}

  /**
   * Get current CDN statistics for all providers or a specific provider.
   * Returns cache hit rates, request counts, and bandwidth usage.
   */
  @Get('stats')
  async getCdnStats(
    @Query('provider') provider?: string,
  ): Promise<CdnMetricsSnapshot[]> {
    const validProvider = this.validateProvider(provider);
    return this.cdnMonitorService.getCdnStats(validProvider);
  }

  /**
   * Get historical CDN metrics from Redis.
   * Returns per-minute cache hit rates and bandwidth data.
   */
  @Get('history')
  async getCdnHistory(
    @Query('provider') provider: string,
    @Query('minutes') minutes?: string,
  ): Promise<Array<{
    minuteBucket: string;
    cacheHitRate: number;
    requestsTotal: number;
    bandwidthBytes: number;
  }>> {
    const validProvider = this.validateProvider(provider) || 'arvancloud';
    const fromMinutes = minutes ? parseInt(minutes, 10) : 60;
    return this.cdnMonitorService.getCdnHistory(validProvider, fromMinutes);
  }

  /**
   * Get bandwidth usage summary per provider.
   * Returns total bytes, average bytes per hour, and hourly breakdown.
   */
  @Get('bandwidth')
  async getBandwidthSummary(
    @Query('provider') provider: string,
    @Query('hours') hours?: string,
  ): Promise<{
    totalBytes: number;
    averageBytesPerHour: number;
    hourlyBreakdown: Array<{ hourBucket: string; bytes: number }>;
  }> {
    const validProvider = this.validateProvider(provider) || 'arvancloud';
    const fromHours = hours ? parseInt(hours, 10) : 24;
    return this.cdnMonitorService.getBandwidthSummary(validProvider, fromHours);
  }

  /**
   * Validate and return a CDN provider name.
   */
  private validateProvider(provider?: string): CdnProvider | undefined {
    if (!provider) return undefined;
    if (provider === 'arvancloud' || provider === 'bunnynet') {
      return provider;
    }
    return undefined;
  }
}
