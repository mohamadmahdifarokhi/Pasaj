import { RedisService } from '../redis';
export declare const MONITORING_KEYS: {
    readonly RESPONSE_TIMES: (endpoint: string, minuteBucket: string) => string;
    readonly ENDPOINT_STATS: (endpoint: string, minuteBucket: string) => string;
    readonly ACTIVE_ENDPOINTS: "metrics:active_endpoints";
    readonly ERROR_COUNT: (endpoint: string, minuteBucket: string) => string;
};
export declare const SLOW_REQUEST_THRESHOLD_MS = 1000;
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
export declare class MonitoringService {
    private readonly redisService;
    private readonly logger;
    constructor(redisService: RedisService);
    getMinuteBucket(timestamp?: Date): string;
    normalizeEndpoint(method: string, path: string): string;
    recordResponseTime(method: string, path: string, responseTimeMs: number, statusCode: number, timestamp?: Date): Promise<void>;
    private updateMinMax;
    getResponseTimeStats(endpoint?: string, fromMinutes?: number): Promise<EndpointStats[]>;
    private generateMinuteBuckets;
    getEndpointSummary(): Promise<EndpointStats[]>;
    getSystemMetrics(): Promise<{
        uptime: number;
        memoryUsage: NodeJS.MemoryUsage;
        cpuUsage: NodeJS.CpuUsage;
        activeEndpoints: number;
    }>;
}
//# sourceMappingURL=monitoring.service.d.ts.map