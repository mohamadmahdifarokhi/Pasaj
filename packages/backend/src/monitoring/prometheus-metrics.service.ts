import { Injectable, OnModuleInit } from '@nestjs/common';
import { promClient as client } from '../utils/safe-require';

// Use require() without type imports to avoid pnpm symlink resolution
// failures in Docker. The packages ARE installed at runtime.
/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
type Registry = any;
type Histogram<T extends string> = any;
type Counter<T extends string> = any;
type Gauge<T extends string> = any;
/* eslint-enable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */

/**
 * Prometheus metrics service for application monitoring.
 * Exposes histograms, counters, and gauges for API response times,
 * database query performance, and system health.
 *
 * Requirement 23.1: Monitor API response times with 1-minute granularity.
 * Requirement 23.2: Monitor database query performance and log slow queries exceeding 1 second.
 */
@Injectable()
export class PrometheusMetricsService implements OnModuleInit {
  private readonly registry: Registry;

  /** Histogram for HTTP request durations (seconds) */
  public readonly httpRequestDuration: Histogram<string>;

  /** Histogram for database query durations (seconds) */
  public readonly dbQueryDuration: Histogram<string>;

  /** Counter for total HTTP requests */
  public readonly httpRequestsTotal: Counter<string>;

  /** Counter for HTTP errors (5xx) */
  public readonly httpErrorsTotal: Counter<string>;

  /** Gauge for active HTTP connections */
  public readonly activeConnections: Gauge<string>;

  /** Counter for slow database queries (>1s) */
  public readonly slowQueriesTotal: Counter<string>;

  constructor() {
    this.registry = new client.Registry();

    // Set default labels
    this.registry.setDefaultLabels({
      app: 'pasaj-backend',
    });

    // HTTP request duration histogram with buckets suited for API monitoring
    // Buckets: 5ms, 10ms, 25ms, 50ms, 100ms, 250ms, 500ms, 1s, 2s, 5s, 10s
    this.httpRequestDuration = new client.Histogram({
      name: 'http_request_duration_seconds',
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10],
      registers: [this.registry],
    });

    // Database query duration histogram
    // Buckets: 1ms, 5ms, 10ms, 25ms, 50ms, 100ms, 250ms, 500ms, 1s, 2.5s, 5s
    this.dbQueryDuration = new client.Histogram({
      name: 'db_query_duration_seconds',
      help: 'Duration of database queries in seconds',
      labelNames: ['operation', 'collection'],
      buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
      registers: [this.registry],
    });

    // Total HTTP requests counter
    this.httpRequestsTotal = new client.Counter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'route', 'status_code'],
      registers: [this.registry],
    });

    // HTTP errors counter
    this.httpErrorsTotal = new client.Counter({
      name: 'http_errors_total',
      help: 'Total number of HTTP 5xx errors',
      labelNames: ['method', 'route', 'status_code'],
      registers: [this.registry],
    });

    // Active connections gauge
    this.activeConnections = new client.Gauge({
      name: 'http_active_connections',
      help: 'Number of active HTTP connections',
      registers: [this.registry],
    });

    // Slow queries counter
    this.slowQueriesTotal = new client.Counter({
      name: 'db_slow_queries_total',
      help: 'Total number of database queries exceeding 1 second',
      labelNames: ['operation', 'collection'],
      registers: [this.registry],
    });
  }

  onModuleInit(): void {
    // Collect default Node.js metrics (CPU, memory, event loop, GC)
    client.collectDefaultMetrics({ register: this.registry });
  }

  /**
   * Record an HTTP request's duration and update counters.
   */
  recordHttpRequest(
    method: string,
    route: string,
    statusCode: number,
    durationSeconds: number,
  ): void {
    const labels = {
      method: method.toUpperCase(),
      route: this.normalizeRoute(route),
      status_code: String(statusCode),
    };

    this.httpRequestDuration.observe(labels, durationSeconds);
    this.httpRequestsTotal.inc(labels);

    if (statusCode >= 500) {
      this.httpErrorsTotal.inc(labels);
    }
  }

  /**
   * Record a database query's duration.
   * Requirement 23.2: Log slow queries exceeding 1 second.
   */
  recordDbQuery(operation: string, collection: string, durationSeconds: number): void {
    const labels = { operation, collection };
    this.dbQueryDuration.observe(labels, durationSeconds);

    if (durationSeconds >= 1) {
      this.slowQueriesTotal.inc(labels);
    }
  }

  /**
   * Get all metrics in Prometheus text format.
   */
  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }

  /**
   * Get the content type for Prometheus metrics response.
   */
  getContentType(): string {
    return this.registry.contentType;
  }

  /**
   * Reset all metrics (useful for testing).
   */
  resetMetrics(): void {
    this.registry.resetMetrics();
  }

  /**
   * Normalize route paths by replacing dynamic segments with placeholders.
   * This prevents high-cardinality labels in Prometheus.
   */
  private normalizeRoute(path: string): string {
    return path
      .replace(/\/[0-9a-f]{24}/gi, '/:id')
      .replace(
        /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
        '/:id',
      )
      .replace(/\/\d+/g, '/:id');
  }
}
