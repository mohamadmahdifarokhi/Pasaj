import { TypesenseService } from './typesense.service';
import { SearchDto } from './dto/search.dto';
import { SearchAnalyticsService } from './search-analytics.service';
export declare class SearchController {
    private readonly typesenseService;
    private readonly searchAnalyticsService;
    private readonly logger;
    constructor(typesenseService: TypesenseService, searchAnalyticsService: SearchAnalyticsService);
    search(searchDto: SearchDto): Promise<{
        meta: {
            page: number;
            perPage: number;
            processingTimeMs: number;
        };
        content?: any;
        products?: any;
        query: string;
        type: "content" | "products" | "all";
    }>;
    getSuggestions(query: string, collection?: 'content' | 'products'): Promise<{
        suggestions: any[];
        query?: undefined;
    } | {
        query: string;
        suggestions: string[];
    }>;
    crossStoreSearch(searchDto: SearchDto): Promise<{
        meta: {
            page: number;
            perPage: number;
            processingTimeMs: number;
        };
        content?: any;
        products?: any;
        query: string;
        type: "content" | "products" | "all";
        crossStore: boolean;
    }>;
    getSearchAnalytics(days?: string): Promise<{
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
    recordClick(body: {
        query: string;
        resultId: string;
        resultType: 'content' | 'product';
        position: number;
    }): Promise<{
        ok: boolean;
    }>;
    private extractFacets;
}
//# sourceMappingURL=search.controller.d.ts.map