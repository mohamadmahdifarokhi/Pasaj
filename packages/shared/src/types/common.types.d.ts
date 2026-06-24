export type Language = 'fa' | 'en';
export type Currency = 'IRR' | 'USD';
export type Direction = 'rtl' | 'ltr';
export interface PaginationParams {
    page: number;
    limit: number;
}
export interface PaginatedResponse<T> {
    data: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}
export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: {
        code: string;
        message: string;
        details?: unknown;
    };
}
export interface DateRange {
    start: Date;
    end: Date;
}
//# sourceMappingURL=common.types.d.ts.map