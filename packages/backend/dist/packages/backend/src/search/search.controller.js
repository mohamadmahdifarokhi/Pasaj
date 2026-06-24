"use strict";
var SearchController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SearchController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const typesense_service_1 = require("./typesense.service");
const search_dto_1 = require("./dto/search.dto");
const search_analytics_service_1 = require("./search-analytics.service");
let SearchController = SearchController_1 = class SearchController {
    typesenseService;
    searchAnalyticsService;
    logger = new common_1.Logger(SearchController_1.name);
    constructor(typesenseService, searchAnalyticsService) {
        this.typesenseService = typesenseService;
        this.searchAnalyticsService = searchAnalyticsService;
    }
    async search(searchDto) {
        const startTime = Date.now();
        const { query, type = 'all', filters = {}, page = 1, perPage = 20 } = searchDto;
        const results = {};
        if (type === 'content' || type === 'all') {
            try {
                const contentResults = await this.typesenseService.searchContent({
                    query,
                    userId: filters.userId,
                    type: filters.contentType,
                    tags: filters.tags,
                    category: filters.categories?.[0],
                    dateRange: filters.dateRange,
                    page,
                    perPage,
                });
                results.content = {
                    hits: contentResults.hits?.map((hit) => ({
                        id: hit.document.id,
                        userId: hit.document.userId,
                        title: hit.document.title,
                        description: hit.document.description,
                        type: hit.document.type,
                        tags: hit.document.tags,
                        category: hit.document.category,
                        viewCount: hit.document.viewCount,
                        createdAt: hit.document.createdAt,
                        score: hit.text_match,
                    })) || [],
                    totalHits: contentResults.found || 0,
                    page: contentResults.page,
                    facets: this.extractFacets(contentResults.facet_counts),
                };
            }
            catch (error) {
                this.logger.error('Content search failed', error);
                results.content = { hits: [], totalHits: 0, page, facets: {} };
            }
        }
        if (type === 'products' || type === 'all') {
            try {
                const productResults = await this.typesenseService.searchProducts({
                    query,
                    userId: filters.userId,
                    priceRange: filters.priceRange,
                    categories: filters.categories,
                    tags: filters.tags,
                    status: filters.status,
                    dateRange: filters.dateRange,
                    page,
                    perPage,
                });
                results.products = {
                    hits: productResults.hits?.map((hit) => ({
                        id: hit.document.id,
                        userId: hit.document.userId,
                        name: hit.document.name,
                        description: hit.document.description,
                        price: hit.document.price,
                        category: hit.document.category,
                        tags: hit.document.tags,
                        status: hit.document.status,
                        sku: hit.document.sku,
                        score: hit.text_match,
                    })) || [],
                    totalHits: productResults.found || 0,
                    page: productResults.page,
                    facets: this.extractFacets(productResults.facet_counts),
                };
            }
            catch (error) {
                this.logger.error('Product search failed', error);
                results.products = { hits: [], totalHits: 0, page, facets: {} };
            }
        }
        const processingTimeMs = Date.now() - startTime;
        const totalHits = (results.content?.totalHits ?? 0) + (results.products?.totalHits ?? 0);
        try {
            await this.searchAnalyticsService.recordSearch({
                query,
                type,
                totalHits,
                processingTimeMs,
            });
        }
        catch (err) {
            this.logger.warn('Failed to record search analytics', err);
        }
        return {
            query,
            type,
            ...results,
            meta: {
                page,
                perPage,
                processingTimeMs,
            },
        };
    }
    async getSuggestions(query, collection = 'content') {
        if (!query || query.trim().length === 0) {
            return { suggestions: [] };
        }
        try {
            const suggestions = await this.typesenseService.getSuggestions(query.trim(), collection);
            return { query: query.trim(), suggestions };
        }
        catch (error) {
            this.logger.error('Suggestions failed', error);
            return { query: query.trim(), suggestions: [] };
        }
    }
    async crossStoreSearch(searchDto) {
        const startTime = Date.now();
        const { query, type = 'all', filters = {}, page = 1, perPage = 20 } = searchDto;
        const crossStoreFilters = { ...filters, userId: undefined };
        const results = {};
        if (type === 'content' || type === 'all') {
            try {
                const contentResults = await this.typesenseService.searchContent({
                    query,
                    type: crossStoreFilters.contentType,
                    tags: crossStoreFilters.tags,
                    category: crossStoreFilters.categories?.[0],
                    dateRange: crossStoreFilters.dateRange,
                    page,
                    perPage,
                });
                results.content = {
                    hits: contentResults.hits?.map((hit) => ({
                        id: hit.document.id,
                        userId: hit.document.userId,
                        title: hit.document.title,
                        description: hit.document.description,
                        type: hit.document.type,
                        tags: hit.document.tags,
                        category: hit.document.category,
                        viewCount: hit.document.viewCount,
                        createdAt: hit.document.createdAt,
                        score: hit.text_match,
                    })) || [],
                    totalHits: contentResults.found || 0,
                    page: contentResults.page,
                    facets: this.extractFacets(contentResults.facet_counts),
                };
            }
            catch (error) {
                this.logger.error('Cross-store content search failed', error);
                results.content = { hits: [], totalHits: 0, page, facets: {} };
            }
        }
        if (type === 'products' || type === 'all') {
            try {
                const productResults = await this.typesenseService.searchProducts({
                    query,
                    priceRange: crossStoreFilters.priceRange,
                    categories: crossStoreFilters.categories,
                    tags: crossStoreFilters.tags,
                    status: crossStoreFilters.status,
                    dateRange: crossStoreFilters.dateRange,
                    page,
                    perPage,
                });
                results.products = {
                    hits: productResults.hits?.map((hit) => ({
                        id: hit.document.id,
                        userId: hit.document.userId,
                        name: hit.document.name,
                        description: hit.document.description,
                        price: hit.document.price,
                        category: hit.document.category,
                        tags: hit.document.tags,
                        status: hit.document.status,
                        sku: hit.document.sku,
                        score: hit.text_match,
                    })) || [],
                    totalHits: productResults.found || 0,
                    page: productResults.page,
                    facets: this.extractFacets(productResults.facet_counts),
                };
            }
            catch (error) {
                this.logger.error('Cross-store product search failed', error);
                results.products = { hits: [], totalHits: 0, page, facets: {} };
            }
        }
        const processingTimeMs = Date.now() - startTime;
        return {
            query,
            type,
            crossStore: true,
            ...results,
            meta: {
                page,
                perPage,
                processingTimeMs,
            },
        };
    }
    async getSearchAnalytics(days = '7') {
        const daysNum = Math.min(Math.max(parseInt(days, 10) || 7, 1), 90);
        return this.searchAnalyticsService.getAnalytics(daysNum);
    }
    async recordClick(body) {
        try {
            await this.searchAnalyticsService.recordClick({
                query: body.query,
                resultId: body.resultId,
                resultType: body.resultType,
                position: body.position,
            });
        }
        catch (err) {
            this.logger.warn('Failed to record click', err);
        }
        return { ok: true };
    }
    extractFacets(facetCounts) {
        if (!facetCounts || !Array.isArray(facetCounts)) {
            return {};
        }
        const facets = {};
        for (const facet of facetCounts) {
            if (facet.field_name && facet.counts) {
                facets[facet.field_name] = facet.counts.map((c) => ({
                    value: c.value,
                    count: c.count,
                }));
            }
        }
        return facets;
    }
};
exports.SearchController = SearchController;
tslib_1.__decorate([
    (0, common_1.Post)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [search_dto_1.SearchDto]),
    tslib_1.__metadata("design:returntype", Promise)
], SearchController.prototype, "search", null);
tslib_1.__decorate([
    (0, common_1.Get)('suggestions'),
    tslib_1.__param(0, (0, common_1.Query)('q')),
    tslib_1.__param(1, (0, common_1.Query)('collection')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], SearchController.prototype, "getSuggestions", null);
tslib_1.__decorate([
    (0, common_1.Post)('cross-store'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [search_dto_1.SearchDto]),
    tslib_1.__metadata("design:returntype", Promise)
], SearchController.prototype, "crossStoreSearch", null);
tslib_1.__decorate([
    (0, common_1.Get)('analytics'),
    tslib_1.__param(0, (0, common_1.Query)('days')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], SearchController.prototype, "getSearchAnalytics", null);
tslib_1.__decorate([
    (0, common_1.Post)('click'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], SearchController.prototype, "recordClick", null);
exports.SearchController = SearchController = SearchController_1 = tslib_1.__decorate([
    (0, common_1.Controller)('search'),
    tslib_1.__metadata("design:paramtypes", [typesense_service_1.TypesenseService,
        search_analytics_service_1.SearchAnalyticsService])
], SearchController);
//# sourceMappingURL=search.controller.js.map