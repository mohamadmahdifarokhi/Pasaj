import { Model } from 'mongoose';
import { Queue } from 'bull';
import { Request } from 'express';
import { AnalyticsEventDocument } from '../schemas/analytics-event.schema';
export interface TrackEventDto {
    type: 'view' | 'click' | 'share' | 'save' | 'product_click';
    userId: string;
    contentId?: string;
    productId?: string;
    sessionId: string;
    metadata: {
        ipAddress: string;
        userAgent: string;
        referrer?: string;
        country?: string;
        city?: string;
        device: 'mobile' | 'tablet' | 'desktop';
        browser?: string;
        os?: string;
    };
}
export interface AnalyticsSummary {
    totalViews: number;
    uniqueViews: number;
    totalClicks: number;
    totalShares: number;
    totalSaves: number;
    productClicks: number;
    engagementRate: number;
}
export interface ContentPerformance {
    contentId: string;
    views: number;
    uniqueViews: number;
    productClicks: number;
    shares: number;
    saves: number;
    ctr: number;
}
export interface TrafficSource {
    source: 'direct' | 'instagram' | 'telegram' | 'google' | 'other';
    count: number;
    percentage: number;
}
export interface GeoDistribution {
    country: string;
    city?: string;
    count: number;
}
export interface DailyStats {
    date: string;
    views: number;
    uniqueViews: number;
    engagements: number;
}
export declare class AnalyticsService {
    private readonly eventModel;
    private readonly analyticsQueue;
    private readonly logger;
    constructor(eventModel: Model<AnalyticsEventDocument>, analyticsQueue: Queue);
    track(dto: TrackEventDto): Promise<void>;
    persistEvent(dto: TrackEventDto): Promise<void>;
    getSummary(userId: string, days?: number): Promise<AnalyticsSummary>;
    getDailyStats(userId: string, days?: number): Promise<DailyStats[]>;
    getTopContent(userId: string, days?: number, limit?: number): Promise<ContentPerformance[]>;
    getTrafficSources(userId: string, days?: number): Promise<TrafficSource[]>;
    getGeoDistribution(userId: string, days?: number, limit?: number): Promise<GeoDistribution[]>;
    exportCsv(userId: string, from: Date, to: Date): Promise<string>;
    extractMetadata(req: Request): TrackEventDto['metadata'];
    private detectDevice;
    private detectBrowser;
    private detectOs;
}
//# sourceMappingURL=analytics.service.d.ts.map