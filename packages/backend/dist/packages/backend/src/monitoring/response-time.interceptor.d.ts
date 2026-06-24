import { NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { MonitoringService } from './monitoring.service';
export declare class ResponseTimeInterceptor implements NestInterceptor {
    private readonly monitoringService;
    private readonly logger;
    constructor(monitoringService: MonitoringService);
    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown>;
}
//# sourceMappingURL=response-time.interceptor.d.ts.map