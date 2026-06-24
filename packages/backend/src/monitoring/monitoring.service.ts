import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../redis';

/**
 * Redis key patterns for monitoring metrics
 */
export const MONITORING_KEYS = {
  // Sorted set: response times per endpoint per minute bucket
  // Key: metrics:response_times:{endpoint}:{minuteBucket}
  // Score: timestamp, Value: response time in ms
  RESPONSE_TIMES: (endpoint: string, minuteBucket: string) =>
    `metrics:response_times:${endpoint}:${minuteBucket}`,

  // Hash: aggregated stats per endpoint per minute
  // Key: metrics:stats:{endpoint}:{minuteBucket}
  // Fields: count, total_ms, min_ms, max_ms, error_count
  ENDPOINT_STATS: (endpoint: string, minuteBucket: string) =>
    `metrics:stats:${endpoint}:${minuteBucket}`,

  // Sorted set: all active endpoints (score = last seen timestamp)
  ACTIVE_ENDPOINTS: 'metrics:active_endpoints',

  // String: error count per endpoint per minute
  ERROR_COUNT: (endpoint: string, minuteBucket: string) =>
    `metrics:errors:${endpoint}:${minuteBucket}`,
} as const;

/** TTL for metric keys: 90 days (requirement 23.7) */
const METRICS_TTL_SECONDS = 90 * 24 * 60 * 60;

/** Slow query threshold in milliseconds */
export const SLOW_REQUEST_THRESHOLD_MS = 1000;

export interface EndpointStats {
  endpoint: string;
  minuteBucket: string;
  count: number;
  totalMs: number;
  minMs: number;
  maxMs: number;
  avgMs: number;
  errorCount: number;
  errorRate: number;
}

export interface ResponseTimeMetric {
  timestamp: number;
  responseTimeMs: number;
}

@Injectable()
export class MonitoringService {
  private readonly logger = new Logger(MonitoringService.name);

  constructor(private readonly redisService: RedisService) {}

  /**
   * Returns the 1-minute bucket string for a given timestamp.
   * Format: YYYY-MM-DDTHH:MM (truncated to minute)
   */
  getMinuteBucket(timestamp: Date = new Date()): string {
    const iso = timestamp.toISOString(); // e.g. "2024-01-15T10:30:45.123Z"
    return iso.slice(0, 16); // "2024-01-15T10:30"
  }

  /**
   * Normalize an endpoint path for use as a Redis key segment.
   * Replaces path params (e.g. /users/123) with placeholders.
   */
  normalizeEndpoint(method: string, path: string): string {
    // Replace MongoDB ObjectId-like segments and UUIDs with :id
    const normalized = path
      .replace(/\/[0-9a-f]{24}/gi, '/:id')
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
      .replace(/\/\d+/g, '/:id');
    return `${method.toUpperCase()}:${normalized}`;
  }

  /**
   * Record a completed request's response time and update aggregated stats.
   * Called by the ResponseTimeInterceptor.
   */
  async recordResponseTime(
    method: string,
    path: string,
    responseTimeMs: number,
    statusCode: number,
    timestamp: Date = new Date(),
  ): Promise<void> {
    if (!this.redisService.isReady()) {
      return; // Gracefully skip if Redis is unavailable
    }

    const endpoint = this.normalizeEndpoint(method, path);
    const bucket = this.getMinuteBucket(timestamp);
    const ts = timestamp.getTime();
    const isError = statusCode >= 500;

    try {
      const client = this.redisService.getClient();
      const statsKey = MONITORING_KEYS.ENDPOINT_STATS(endpoint, bucket);
      const activeKey = MONITORING_KEYS.ACTIVE_ENDPOINTS;

      // Use a pipeline for atomic multi-command execution
      const pipeline = client.pipeline();

      // Update aggregated stats hash
      pipeline.hincrbyfloat(statsKey, 'count', 1);
      pipeline.hincrbyfloat(statsKey, 'total_ms', responseTimeMs);
      pipeline.expire(statsKey, METRICS_TTL_SECONDS);

      // Track min/max using Lua-like approach: set only if better
      // We'll handle min/max in the get phase by reading all samples
      // For now store them as running min/max
      pipeline.hsetnx(statsKey, 'min_ms', String(responseTimeMs));
      pipeline.hsetnx(statsKey, 'max_ms', String(responseTimeMs));

      if (isError) {
        pipeline.hincrbyfloat(statsKey, 'error_count', 1);
      }

      // Track active endpoints (score = last seen timestamp)
      pipeline.zadd(activeKey, ts, endpoint);
      pipeline.expire(activeKey, METRICS_TTL_SECONDS);

      await pipeline.exec();

      // Update min/max separately (can't do conditional set in pipeline easily)
      await this.updateMinMax(statsKey, responseTimeMs);
    } catch (error) {
      this.logger.error('Failed to record response time metric', error);
    }
  }

  /**
   * Update min/max response time for a stats key.
   */
  private async updateMinMax(statsKey: string, responseTimeMs: number): Promise<void> {
    try {
      const client = this.redisService.getClient();
      const current = await client.hmget(statsKey, 'min_ms', 'max_ms');
      const currentMin = current[0] !== null ? parseFloat(current[0]) : responseTimeMs;
      const currentMax = current[1] !== null ? parseFloat(current[1]) : responseTimeMs;

      const pipeline = client.pipeline();
      if (responseTimeMs < currentMin) {
        pipeline.hset(statsKey, 'min_ms', String(responseTimeMs));
      }
      if (responseTimeMs > currentMax) {
        pipeline.hset(statsKey, 'max_ms', String(responseTimeMs));
      }
      await pipeline.exec();
    } catch (error) {
      this.logger.error('Failed to update min/max metrics', error);
    }
  }

  /**
   * Get aggregated response time stats for a specific endpoint and time range.
   * Returns stats grouped by 1-minute buckets.
   */
  async getResponseTimeStats(
    endpoint?: string,
    fromMinutes: number = 60,
  ): Promise<EndpointStats[]> {
    if (!this.redisService.isReady()) {
      return [];
    }

    try {
      const client = this.redisService.getClient();
      const now = new Date();
      const results: EndpointStats[] = [];

      // Get list of endpoints to query
      let endpoints: string[];
      if (endpoint) {
        endpoints = [endpoint];
      } else {
        // Get all active endpoints seen in the last fromMinutes
        const cutoff = now.getTime() - fromMinutes * 60 * 1000;
        endpoints = await client.zrangebyscore(
          MONITORING_KEYS.ACTIVE_ENDPOINTS,
          cutoff,
          '+inf',
        );
      }

      // Generate minute buckets for the requested range
      const buckets = this.generateMinuteBuckets(now, fromMinutes);

      for (const ep of endpoints) {
        for (const bucket of buckets) {
          const statsKey = MONITORING_KEYS.ENDPOINT_STATS(ep, bucket);
          const stats = await client.hgetall(statsKey);

          if (stats && Object.keys(stats).length > 0) {
            const count = parseFloat(stats['count'] || '0');
            const totalMs = parseFloat(stats['total_ms'] || '0');
            const minMs = parseFloat(stats['min_ms'] || '0');
            const maxMs = parseFloat(stats['max_ms'] || '0');
            const errorCount = parseFloat(stats['error_count'] || '0');

            results.push({
              endpoint: ep,
              minuteBucket: bucket,
              count,
              totalMs,
              minMs,
              maxMs,
              avgMs: count > 0 ? totalMs / count : 0,
              errorCount,
              errorRate: count > 0 ? errorCount / count : 0,
            });
          }
        }
      }

      return results.sort((a, b) => a.minuteBucket.localeCompare(b.minuteBucket));
    } catch (error) {
      this.logger.error('Failed to get response time stats', error);
      return [];
    }
  }

  /**
   * Generate an array of minute bucket strings from `now` going back `minutes`.
   */
  private generateMinuteBuckets(now: Date, minutes: number): string[] {
    const buckets: string[] = [];
    for (let i = 0; i < minutes; i++) {
      const d = new Date(now.getTime() - i * 60 * 1000);
      buckets.push(this.getMinuteBucket(d));
    }
    return buckets;
  }

  /**
   * Get a summary of all active endpoints with their latest stats.
   */
  async getEndpointSummary(): Promise<EndpointStats[]> {
    return this.getResponseTimeStats(undefined, 60);
  }

  /**
   * Get system health metrics for the health check endpoint.
   */
  async getSystemMetrics(): Promise<{
    uptime: number;
    memoryUsage: NodeJS.MemoryUsage;
    cpuUsage: NodeJS.CpuUsage;
    activeEndpoints: number;
  }> {
    let activeEndpoints = 0;

    if (this.redisService.isReady()) {
      try {
        const client = this.redisService.getClient();
        const cutoff = Date.now() - 5 * 60 * 1000; // last 5 minutes
        activeEndpoints = await client.zcount(
          MONITORING_KEYS.ACTIVE_ENDPOINTS,
          cutoff,
          '+inf',
        );
      } catch {
        // ignore
      }
    }

    return {
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage(),
      activeEndpoints,
    };
  }
}
