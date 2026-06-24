import { NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { PrometheusMetricsService } from './prometheus-metrics.service';
export declare class PrometheusHttpInterceptor implements NestInterceptor {
    private readonly metricsService;
    constructor(metricsService: PrometheusMetricsService);
    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown>;
}
//# sourceMappingURL=prometheus-http.interceptor.d.ts.map