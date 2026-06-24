import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { PrometheusMetricsService } from './prometheus-metrics.service';

/**
 * Interceptor that records HTTP request durations as Prometheus histogram observations.
 * Automatically tracks all API response times.
 *
 * Requirement 23.1: Monitor API response times with 1-minute granularity.
 */
@Injectable()
export class PrometheusHttpInterceptor implements NestInterceptor {
  constructor(private readonly metricsService: PrometheusMetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<{ method: string; path: string; url: string }>();
    const response = httpContext.getResponse<{ statusCode: number }>();

    const startTime = process.hrtime.bigint();

    this.metricsService.activeConnections.inc();

    return next.handle().pipe(
      tap({
        next: () => {
          const durationNs = Number(process.hrtime.bigint() - startTime);
          const durationSeconds = durationNs / 1e9;
          const route = request.path || request.url;

          this.metricsService.recordHttpRequest(
            request.method,
            route,
            response.statusCode,
            durationSeconds,
          );
          this.metricsService.activeConnections.dec();
        },
        error: () => {
          const durationNs = Number(process.hrtime.bigint() - startTime);
          const durationSeconds = durationNs / 1e9;
          const route = request.path || request.url;

          this.metricsService.recordHttpRequest(
            request.method,
            route,
            500,
            durationSeconds,
          );
          this.metricsService.activeConnections.dec();
        },
      }),
    );
  }
}
