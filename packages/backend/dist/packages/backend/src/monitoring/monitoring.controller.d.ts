import { MonitoringService, EndpointStats } from './monitoring.service';
export declare class MonitoringController {
    private readonly monitoringService;
    constructor(monitoringService: MonitoringService);
    getResponseTimes(endpoint?: string, minutes?: string): Promise<EndpointStats[]>;
    getSummary(): Promise<EndpointStats[]>;
    getSystemMetrics(): Promise<{
        uptime: number;
        memoryUsage: NodeJS.MemoryUsage;
        cpuUsage: NodeJS.CpuUsage;
        activeEndpoints: number;
    }>;
    getErrorRates(minutes?: string): Promise<Array<{
        endpoint: string;
        minuteBucket: string;
        errorCount: number;
        totalCount: number;
        errorRate: number;
    }>>;
    getRequestCounts(minutes?: string): Promise<Array<{
        endpoint: string;
        minuteBucket: string;
        count: number;
        avgResponseTimeMs: number;
    }>>;
}
//# sourceMappingURL=monitoring.controller.d.ts.map