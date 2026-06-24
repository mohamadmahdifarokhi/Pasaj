import { OnModuleInit } from '@nestjs/common';
type Histogram<T extends string> = any;
type Counter<T extends string> = any;
type Gauge<T extends string> = any;
export declare class PrometheusMetricsService implements OnModuleInit {
    private readonly registry;
    readonly httpRequestDuration: Histogram<string>;
    readonly dbQueryDuration: Histogram<string>;
    readonly httpRequestsTotal: Counter<string>;
    readonly httpErrorsTotal: Counter<string>;
    readonly activeConnections: Gauge<string>;
    readonly slowQueriesTotal: Counter<string>;
    constructor();
    onModuleInit(): void;
    recordHttpRequest(method: string, route: string, statusCode: number, durationSeconds: number): void;
    recordDbQuery(operation: string, collection: string, durationSeconds: number): void;
    getMetrics(): Promise<string>;
    getContentType(): string;
    resetMetrics(): void;
    private normalizeRoute;
}
export {};
//# sourceMappingURL=prometheus-metrics.service.d.ts.map