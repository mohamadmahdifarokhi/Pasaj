import { Request } from 'express';
import { AnalyticsService } from '../analytics/analytics.service';
export declare class ApiV1AnalyticsController {
    private readonly analyticsService;
    constructor(analyticsService: AnalyticsService);
    getOverview(req: Request, days?: string): Promise<{
        period: {
            days: number;
        };
        summary: import("../analytics/analytics.service").AnalyticsSummary;
        trafficSources: import("../analytics/analytics.service").TrafficSource[];
    }>;
    getContentAnalytics(req: Request, contentId: string, days?: string): Promise<{
        contentId: string;
        period: {
            days: number;
        };
        metrics: import("../analytics/analytics.service").ContentPerformance;
    }>;
    getProductAnalytics(req: Request, productId: string, days?: string): Promise<{
        productId: string;
        period: {
            days: number;
        };
        metrics: {
            totalProductClicks: number;
            engagementRate: number;
        };
    }>;
    getDailyAnalytics(req: Request, days?: string): Promise<{
        period: {
            days: number;
        };
        data: import("../analytics/analytics.service").DailyStats[];
    }>;
}
//# sourceMappingURL=api-v1-analytics.controller.d.ts.map