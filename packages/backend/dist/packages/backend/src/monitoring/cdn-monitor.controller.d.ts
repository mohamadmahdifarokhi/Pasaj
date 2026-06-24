import { CdnMonitorService, CdnMetricsSnapshot } from './cdn-monitor.service';
export declare class CdnMonitorController {
    private readonly cdnMonitorService;
    constructor(cdnMonitorService: CdnMonitorService);
    getCdnStats(provider?: string): Promise<CdnMetricsSnapshot[]>;
    getCdnHistory(provider: string, minutes?: string): Promise<Array<{
        minuteBucket: string;
        cacheHitRate: number;
        requestsTotal: number;
        bandwidthBytes: number;
    }>>;
    getBandwidthSummary(provider: string, hours?: string): Promise<{
        totalBytes: number;
        averageBytesPerHour: number;
        hourlyBreakdown: Array<{
            hourBucket: string;
            bytes: number;
        }>;
    }>;
    private validateProvider;
}
//# sourceMappingURL=cdn-monitor.controller.d.ts.map