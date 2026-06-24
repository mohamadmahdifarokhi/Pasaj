declare class PriceRangeDto {
    min: number;
    max: number;
}
declare class DateRangeDto {
    start: string;
    end: string;
}
declare class SearchFiltersDto {
    userId?: string;
    contentType?: ('video' | 'image')[];
    priceRange?: PriceRangeDto;
    categories?: string[];
    tags?: string[];
    status?: ('active' | 'draft' | 'archived')[];
    dateRange?: DateRangeDto;
}
export declare class SearchDto {
    query: string;
    type?: 'content' | 'products' | 'all';
    filters?: SearchFiltersDto;
    page?: number;
    perPage?: number;
}
export {};
//# sourceMappingURL=search.dto.d.ts.map