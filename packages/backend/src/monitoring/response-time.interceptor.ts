import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { MonitoringService, SLOW_REQUEST_THRESHOLD_MS } from './monitoring.service';

/**
 * Interceptor that records API response times for every request.
 * Integrates with MonitoringService to store metrics in Redis with 1-minute granularity.
 * Requirement 23.1: Monitor API response times with 1-minute granularity.
 */
@Injectable()
export class ResponseTimeInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ResponseTimeInterceptor.name);

  constructor(private readonly monitoringService: MonitoringService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const startTime = Date.now();
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<{
      method: string;
      path: string;
      url: string;
    }>();
    const response = httpContext.getResponse<{ statusCode: number }>();

    const method = request.method;
    const path = request.path || request.url;

    return next.handle().pipe(
      tap({
        next: () => {
          const responseTimeMs = Date.now() - startTime;
          const statusCode = response.statusCode;

          if (responseTimeMs >= SLOW_REQUEST_THRESHOLD_MS) {
            this.logger.warn(
              `Slow request detected: ${method} ${path} took ${responseTimeMs}ms (status: ${statusCode})`,
            );
          }

          // Fire-and-forget: don't block the response
          this.monitoringService
            .recordResponseTime(method, path, responseTimeMs, statusCode)
            .catch((err) => {
              this.logger.error('Failed to record response time', err);
            });
        },
        error: (err: Error) => {
          const responseTimeMs = Date.now() - startTime;
          // Record as 500 error
          this.monitoringService
            .recordResponseTime(method, path, responseTimeMs, 500)
            .catch((recordErr) => {
              this.logger.error('Failed to record error response time', recordErr);
            });
        },
      }),
    );
  }
}
