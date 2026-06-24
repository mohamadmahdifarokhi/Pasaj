import { OnModuleInit } from '@nestjs/common';
import { Connection } from 'mongoose';
import { PrometheusMetricsService } from './prometheus-metrics.service';
export declare class DbQueryMonitorService implements OnModuleInit {
    private readonly connection;
    private readonly metricsService;
    private readonly logger;
    constructor(connection: Connection, metricsService: PrometheusMetricsService);
    onModuleInit(): void;
    private setupQueryMonitoring;
}
//# sourceMappingURL=db-query-monitor.service.d.ts.map