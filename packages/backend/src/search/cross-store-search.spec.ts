/**
 * Task 13.8 – Implement cross-store search
 * Tests: POST /api/search/cross-store returns results from all stores.
 * Requirements: 7.9
 */

import { Test, TestingModule } from '@nestjs/testing';
import { SearchController } from './search.controller';
import { TypesenseService } from './typesense.service';
import { SearchAnalyticsService } from './search-analytics.service';

const mockHit = (overrides: Record<string, any> = {}) => ({
  document: {
    id: 'result-1',
    userId: 'store-owner-1',
    name: 'محصول تست',
    description: 'توضیح',
    price: 100000,
    category: 'لباس',
    tags: ['تست'],
    status: 'active',
    ...overrides,
  },
  text_match: 1000,
});

describe('13.8 Cross-Store Search – POST /api/search/cross-store', () => {
  let controller: SearchController;
  let typesenseService: any;

  beforeEach(async () => {
    typesenseService = {
      searchContent: jest.fn().mockResolvedValue({ hits: [], found: 0, page: 1, facet_counts: [] }),
      searchProducts: jest.fn().mockResolvedValue({ hits: [], found: 0, page: 1, facet_counts: [] }),
      getSuggestions: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SearchController],
      providers: [
        { provide: TypesenseService, useValue: typesenseService },
        SearchAnalyticsService,
      ],
    }).compile();

    controller = module.get<SearchController>(SearchController);
  });

  it('should search both content and products across all stores', async () => {
    typesenseService.searchContent.mockResolvedValue({
      hits: [mockHit({ id: 'c-1', title: 'ویدیو کتاب', type: 'video' })],
      found: 1, page: 1, facet_counts: [],
    });
    typesenseService.searchProducts.mockResolvedValue({
      hits: [mockHit({ id: 'p-1' })],
      found: 1, page: 1, facet_counts: [],
    });

    const result = await controller.crossStoreSearch({ query: 'کتاب', type: 'all' });

    expect(result.crossStore).toBe(true);
    expect(result.content?.totalHits).toBe(1);
    expect(result.products?.totalHits).toBe(1);
  });

  it('should NOT pass userId to search (cross-store = all stores)', async () => {
    typesenseService.searchProducts.mockResolvedValue({ hits: [], found: 0, page: 1, facet_counts: [] });

    await controller.crossStoreSearch({
      query: 'محصول',
      type: 'products',
      filters: { userId: 'some-user' },
    });

    // searchProducts must be called WITHOUT userId
    expect(typesenseService.searchProducts).toHaveBeenCalledWith(
      expect.not.objectContaining({ userId: 'some-user' }),
    );
    // No userId property at all, or undefined
    const callArg = typesenseService.searchProducts.mock.calls[0][0];
    expect(callArg.userId).toBeUndefined();
  });

  it('should still apply non-userId filters in cross-store search', async () => {
    typesenseService.searchProducts.mockResolvedValue({ hits: [], found: 0, page: 1, facet_counts: [] });

    await controller.crossStoreSearch({
      query: 'کفش',
      type: 'products',
      filters: {
        priceRange: { min: 100000, max: 500000 },
        categories: ['کفش'],
      },
    });

    expect(typesenseService.searchProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        priceRange: { min: 100000, max: 500000 },
        categories: ['کفش'],
      }),
    );
  });

  it('should rank results by relevance (text_match score is present)', async () => {
    typesenseService.searchProducts.mockResolvedValue({
      hits: [
        { document: { id: 'p-1', name: 'محصول', userId: 'u-1', description: '', price: 100, category: 'a', tags: [], status: 'active' }, text_match: 900 },
        { document: { id: 'p-2', name: 'محصول خوب', userId: 'u-2', description: '', price: 200, category: 'b', tags: [], status: 'active' }, text_match: 1200 },
      ],
      found: 2, page: 1, facet_counts: [],
    });

    const result = await controller.crossStoreSearch({ query: 'محصول', type: 'products' });
    // Scores should be present
    const hits = result.products.hits;
    expect(hits[0].score).toBeDefined();
    expect(hits[1].score).toBeDefined();
  });

  it('should return results from multiple different store owners', async () => {
    typesenseService.searchProducts.mockResolvedValue({
      hits: [
        mockHit({ id: 'p-1', userId: 'store-1' }),
        mockHit({ id: 'p-2', userId: 'store-2' }),
        mockHit({ id: 'p-3', userId: 'store-3' }),
      ],
      found: 3, page: 1, facet_counts: [],
    });

    const result = await controller.crossStoreSearch({ query: 'محصول', type: 'products' });
    const userIds = result.products.hits.map((h: any) => h.userId);
    const uniqueStores = new Set(userIds);
    expect(uniqueStores.size).toBe(3);
  });

  it('should include crossStore: true flag in response', async () => {
    const result = await controller.crossStoreSearch({ query: 'تست' });
    expect(result.crossStore).toBe(true);
  });

  it('should handle search failures gracefully', async () => {
    typesenseService.searchContent.mockRejectedValue(new Error('Typesense down'));
    typesenseService.searchProducts.mockRejectedValue(new Error('Typesense down'));

    const result = await controller.crossStoreSearch({ query: 'تست', type: 'all' });
    expect(result.content?.hits).toHaveLength(0);
    expect(result.products?.hits).toHaveLength(0);
  });

  it('should support pagination', async () => {
    typesenseService.searchContent.mockResolvedValue({ hits: [], found: 50, page: 3, facet_counts: [] });

    const result = await controller.crossStoreSearch({
      query: 'ویدیو',
      type: 'content',
      page: 3,
      perPage: 10,
    });

    expect(result.meta.page).toBe(3);
    expect(result.meta.perPage).toBe(10);
    expect(typesenseService.searchContent).toHaveBeenCalledWith(
      expect.objectContaining({ page: 3, perPage: 10 }),
    );
  });
});
