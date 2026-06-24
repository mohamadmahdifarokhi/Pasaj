import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
  Logger,
} from '@nestjs/common';
import { TypesenseService } from './typesense.service';
import { SearchDto } from './dto/search.dto';
import { SearchAnalyticsService } from './search-analytics.service';

/**
 * Search result hit from Typesense
 */
interface SearchHit {
  id: string;
  [key: string]: any;
}

/**
 * Facet count from Typesense
 */
interface FacetCount {
  value: string;
  count: number;
}

/**
 * Search API Controller
 *
 * Provides a unified search endpoint that queries both content and products
 * in Typesense. Supports Persian text, fuzzy matching, filters, and pagination.
 *
 * Requirements: 7.2 - Return relevant products within 200 milliseconds
 */
@Controller('search')
export class SearchController {
  private readonly logger = new Logger(SearchController.name);

  constructor(
    private readonly typesenseService: TypesenseService,
    private readonly searchAnalyticsService: SearchAnalyticsService,
  ) {}

  /**
   * POST /api/search
   *
   * Unified search endpoint supporting content and product search
   * with filters and pagination. Also records search analytics.
   *
   * Requirements: 7.2
   */
  @Post()
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async search(@Body() searchDto: SearchDto) {
    const startTime = Date.now();
    const { query, type = 'all', filters = {}, page = 1, perPage = 20 } = searchDto;

    const results: {
      content?: any;
      products?: any;
    } = {};

    // Search content if type is 'content' or 'all'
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
          hits: contentResults.hits?.map((hit: any) => ({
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
      } catch (error) {
        this.logger.error('Content search failed', error);
        results.content = { hits: [], totalHits: 0, page, facets: {} };
      }
    }

    // Search products if type is 'products' or 'all'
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
          hits: productResults.hits?.map((hit: any) => ({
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
      } catch (error) {
        this.logger.error('Product search failed', error);
        results.products = { hits: [], totalHits: 0, page, facets: {} };
      }
    }

    const processingTimeMs = Date.now() - startTime;
    const totalHits =
      (results.content?.totalHits ?? 0) + (results.products?.totalHits ?? 0);

    // Record search analytics (Requirement 7.2 / Task 13.9)
    try {
      await this.searchAnalyticsService.recordSearch({
        query,
        type,
        totalHits,
        processingTimeMs,
      });
    } catch (err) {
      // Analytics failure must never affect search results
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

  /**
   * GET /api/search/suggestions
   *
   * Returns autocomplete suggestions for a partial query.
   * Suggests similar terms when no results are found.
   *
   * Requirements: 7.7
   */
  @Get('suggestions')
  async getSuggestions(
    @Query('q') query: string,
    @Query('collection') collection: 'content' | 'products' = 'content',
  ) {
    if (!query || query.trim().length === 0) {
      return { suggestions: [] };
    }

    try {
      const suggestions = await this.typesenseService.getSuggestions(
        query.trim(),
        collection,
      );
      return { query: query.trim(), suggestions };
    } catch (error) {
      this.logger.error('Suggestions failed', error);
      return { query: query.trim(), suggestions: [] };
    }
  }

  /**
   * POST /api/search/cross-store
   *
   * Search across all stores on the platform homepage.
   * Results are ranked by relevance score (text_match) and popularity (viewCount/price).
   *
   * Requirements: 7.9
   */
  @Post('cross-store')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async crossStoreSearch(@Body() searchDto: SearchDto) {
    const startTime = Date.now();
    const { query, type = 'all', filters = {}, page = 1, perPage = 20 } = searchDto;

    // Cross-store search omits userId filter so all stores are included
    const crossStoreFilters = { ...filters, userId: undefined };

    const results: { content?: any; products?: any } = {};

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
          hits: contentResults.hits?.map((hit: any) => ({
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
      } catch (error) {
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
          hits: productResults.hits?.map((hit: any) => ({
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
      } catch (error) {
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

  /**
   * GET /api/search/analytics
   *
   * Returns search analytics: popular queries, zero-result queries, click-through rates.
   *
   * Requirements: 7.2 (Task 13.9)
   */
  @Get('analytics')
  async getSearchAnalytics(
    @Query('days') days: string = '7',
  ) {
    const daysNum = Math.min(Math.max(parseInt(days, 10) || 7, 1), 90);
    return this.searchAnalyticsService.getAnalytics(daysNum);
  }

  /**
   * POST /api/search/click
   *
   * Record a click on a search result for analytics.
   *
   * Requirements: 7.2 (Task 13.9)
   */
  @Post('click')
  @HttpCode(HttpStatus.OK)
  async recordClick(
    @Body() body: { query: string; resultId: string; resultType: 'content' | 'product'; position: number },
  ) {
    try {
      await this.searchAnalyticsService.recordClick({
        query: body.query,
        resultId: body.resultId,
        resultType: body.resultType,
        position: body.position,
      });
    } catch (err) {
      this.logger.warn('Failed to record click', err);
    }
    return { ok: true };
  }

  /**
   * Extract facets from Typesense facet_counts response
   */
  private extractFacets(facetCounts: any[] | undefined): Record<string, FacetCount[]> {
    if (!facetCounts || !Array.isArray(facetCounts)) {
      return {};
    }

    const facets: Record<string, FacetCount[]> = {};

    for (const facet of facetCounts) {
      if (facet.field_name && facet.counts) {
        facets[facet.field_name] = facet.counts.map((c: any) => ({
          value: c.value,
          count: c.count,
        }));
      }
    }

    return facets;
  }
}
