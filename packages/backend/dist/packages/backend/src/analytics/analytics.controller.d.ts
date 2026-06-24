import { Request, Response } from 'express';
import { AnalyticsService, TrackEventDto } from './analytics.service';
export declare class AnalyticsController {
    private readonly analyticsService;
    constructor(analyticsService: AnalyticsService);
    track(body: Omit<TrackEventDto, 'metadata'> & {
        metadata?: Partial<TrackEventDto['metadata']>;
    }, req: Request): Promise<{
        ok: boolean;
    }>;
    getSummary(userId: string, days?: string): Promise<import("./analytics.service").AnalyticsSummary>;
    getDailyStats(userId: string, days?: string): Promise<import("./analytics.service").DailyStats[]>;
    getTopContent(userId: string, days?: string, limit?: string): Promise<import("./analytics.service").ContentPerformance[]>;
    getTrafficSources(userId: string, days?: string): Promise<import("./analytics.service").TrafficSource[]>;
    getGeoDistribution(userId: string, days?: string): Promise<import("./analytics.service").GeoDistribution[]>;
    exportCsv(userId: string, from: string, to: string, res: Response): Promise<void>;
}
//# sourceMappingURL=analytics.controller.d.ts.map