export declare class SearchAnalyticsService {
    private readonly logger;
    private readonly searchEvents;
    private readonly clickEvents;
    private readonly MAX_EVENTS;
    recordSearch(params: {
        query: string;
        type: string;
        totalHits: number;
        processingTimeMs: number;
    }): Promise<void>;
    recordClick(params: {
        query: string;
        resultId: string;
        resultType: 'content' | 'product';
        position: number;
    }): Promise<void>;
    getAnalytics(days?: number): Promise<{
        period: {
            days: number;
            from: Date;
            to: Date;
        };
        totalSearches: number;
        avgProcessingTimeMs: number;
        topQueries: {
            query: string;
            count: number;
            avgHits: number;
        }[];
        zeroResultQueries: {
            query: string;
            count: number;
        }[];
        clickThroughRate: number;
        topClickedResults: {
            resultId: string;
            resultType: string;
            count: number;
        }[];
    }>;
    private append;
}
//# sourceMappingURL=search-analytics.service.d.ts.map