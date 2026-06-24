import { Test, TestingModule } from '@nestjs/testing';
import { SearchController } from './search.controller';
import { TypesenseService } from './typesense.service';
import { SearchAnalyticsService } from './search-analytics.service';

describe('SearchController', () => {
  let controller: SearchController;
  let typesenseService: any;

  beforeEach(async () => {
    typesenseService = {
      searchContent: jest.fn(),
      searchProducts: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SearchController],
      providers: [
        {
          provide: TypesenseService,
          useValue: typesenseService,
        },
        SearchAnalyticsService,
      ],
    }).compile();

    controller = module.get<SearchController>(SearchController);
  });

  describe('POST /api/search', () => {
    it('should search both content and products when type is "all"', async () => {
      typesenseService.searchContent.mockResolvedValue({
        hits: [
          {
            document: {
              id: 'content-1',
              userId: 'user-1',
              title: 'تست محتوا',
              description: 'توضیحات',
              type: 'video',
              tags: ['تست'],
              category: 'آموزش',
              viewCount: 100,
              createdAt: 1700000000,
            },
            text_match: 1000,
          },
        ],
        found: 1,
        page: 1,
        facet_counts: [],
      });

      typesenseService.searchProducts.mockResolvedValue({
        hits: [
          {
            document: {
              id: 'product-1',
              userId: 'user-1',
              name: 'محصول تست',
              description: 'توضیحات محصول',
              price: 500000,
              category: 'لباس',
              tags: ['تست'],
              status: 'active',
              sku: 'SKU-001',
            },
            text_match: 900,
          },
        ],
        found: 1,
        page: 1,
        facet_counts: [
          {
            field_name: 'category',
            counts: [{ value: 'لباس', count: 1 }],
          },
        ],
      });

      const result = await controller.search({
        query: 'تست',
        type: 'all',
      });

      expect(result.query).toBe('تست');
      expect(result.type).toBe('all');
      expect(result.content.hits).toHaveLength(1);
      expect(result.content.hits[0].id).toBe('content-1');
      expect(result.content.hits[0].title).toBe('تست محتوا');
      expect(result.content.totalHits).toBe(1);
      expect(result.products.hits).toHaveLength(1);
      expect(result.products.hits[0].id).toBe('product-1');
      expect(result.products.hits[0].name).toBe('محصول تست');
      expect(result.products.totalHits).toBe(1);
      expect(result.products.facets.category).toEqual([
        { value: 'لباس', count: 1 },
      ]);
      expect(result.meta.processingTimeMs).toBeDefined();
      expect(result.meta.page).toBe(1);
      expect(result.meta.perPage).toBe(20);
    });

    it('should search only content when type is "content"', async () => {
      typesenseService.searchContent.mockResolvedValue({
        hits: [],
        found: 0,
        page: 1,
        facet_counts: [],
      });

      const result = await controller.search({
        query: 'جستجو',
        type: 'content',
      });

      expect(result.content).toBeDefined();
      expect(result.products).toBeUndefined();
      expect(typesenseService.searchContent).toHaveBeenCalled();
      expect(typesenseService.searchProducts).not.toHaveBeenCalled();
    });

    it('should search only products when type is "products"', async () => {
      typesenseService.searchProducts.mockResolvedValue({
        hits: [],
        found: 0,
        page: 1,
        facet_counts: [],
      });

      const result = await controller.search({
        query: 'محصول',
        type: 'products',
      });

      expect(result.products).toBeDefined();
      expect(result.content).toBeUndefined();
      expect(typesenseService.searchProducts).toHaveBeenCalled();
      expect(typesenseService.searchContent).not.toHaveBeenCalled();
    });

    it('should pass filters to search services', async () => {
      typesenseService.searchProducts.mockResolvedValue({
        hits: [],
        found: 0,
        page: 1,
        facet_counts: [],
      });

      await controller.search({
        query: 'لباس',
        type: 'products',
        filters: {
          userId: 'user-123',
          priceRange: { min: 100000, max: 500000 },
          categories: ['پوشاک'],
          tags: ['زنانه'],
          status: ['active'],
        },
        page: 2,
        perPage: 10,
      });

      expect(typesenseService.searchProducts).toHaveBeenCalledWith({
        query: 'لباس',
        userId: 'user-123',
        priceRange: { min: 100000, max: 500000 },
        categories: ['پوشاک'],
        tags: ['زنانه'],
        status: ['active'],
        page: 2,
        perPage: 10,
      });
    });

    it('should pass content filters correctly', async () => {
      typesenseService.searchContent.mockResolvedValue({
        hits: [],
        found: 0,
        page: 1,
        facet_counts: [],
      });

      await controller.search({
        query: 'ویدیو',
        type: 'content',
        filters: {
          userId: 'user-456',
          contentType: ['video'],
          tags: ['آموزش'],
          categories: ['تکنولوژی'],
        },
        page: 1,
        perPage: 15,
      });

      expect(typesenseService.searchContent).toHaveBeenCalledWith({
        query: 'ویدیو',
        userId: 'user-456',
        type: ['video'],
        tags: ['آموزش'],
        category: 'تکنولوژی',
        page: 1,
        perPage: 15,
      });
    });

    it('should use default pagination when not provided', async () => {
      typesenseService.searchContent.mockResolvedValue({
        hits: [],
        found: 0,
        page: 1,
        facet_counts: [],
      });
      typesenseService.searchProducts.mockResolvedValue({
        hits: [],
        found: 0,
        page: 1,
        facet_counts: [],
      });

      const result = await controller.search({
        query: 'تست',
      });

      expect(result.meta.page).toBe(1);
      expect(result.meta.perPage).toBe(20);
      expect(typesenseService.searchContent).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, perPage: 20 }),
      );
    });

    it('should handle content search errors gracefully', async () => {
      typesenseService.searchContent.mockRejectedValue(new Error('Typesense unavailable'));
      typesenseService.searchProducts.mockResolvedValue({
        hits: [
          {
            document: {
              id: 'p-1',
              userId: 'u-1',
              name: 'محصول',
              description: 'توضیح',
              price: 100000,
              category: 'عمومی',
              tags: [],
              status: 'active',
            },
            text_match: 500,
          },
        ],
        found: 1,
        page: 1,
        facet_counts: [],
      });

      const result = await controller.search({
        query: 'تست',
        type: 'all',
      });

      // Content should return empty results on error
      expect(result.content.hits).toHaveLength(0);
      expect(result.content.totalHits).toBe(0);
      // Products should still work
      expect(result.products.hits).toHaveLength(1);
    });

    it('should handle product search errors gracefully', async () => {
      typesenseService.searchContent.mockResolvedValue({
        hits: [],
        found: 0,
        page: 1,
        facet_counts: [],
      });
      typesenseService.searchProducts.mockRejectedValue(new Error('Connection timeout'));

      const result = await controller.search({
        query: 'تست',
        type: 'all',
      });

      // Content should work
      expect(result.content.hits).toHaveLength(0);
      // Products should return empty results on error
      expect(result.products.hits).toHaveLength(0);
      expect(result.products.totalHits).toBe(0);
    });

    it('should include processing time in response', async () => {
      typesenseService.searchContent.mockResolvedValue({
        hits: [],
        found: 0,
        page: 1,
        facet_counts: [],
      });
      typesenseService.searchProducts.mockResolvedValue({
        hits: [],
        found: 0,
        page: 1,
        facet_counts: [],
      });

      const result = await controller.search({
        query: 'تست',
        type: 'all',
      });

      expect(result.meta.processingTimeMs).toBeGreaterThanOrEqual(0);
      expect(typeof result.meta.processingTimeMs).toBe('number');
    });

    it('should extract facets from Typesense response', async () => {
      typesenseService.searchProducts.mockResolvedValue({
        hits: [],
        found: 0,
        page: 1,
        facet_counts: [
          {
            field_name: 'category',
            counts: [
              { value: 'لباس', count: 5 },
              { value: 'کفش', count: 3 },
            ],
          },
          {
            field_name: 'tags',
            counts: [
              { value: 'زنانه', count: 4 },
              { value: 'مردانه', count: 2 },
            ],
          },
        ],
      });

      const result = await controller.search({
        query: 'پوشاک',
        type: 'products',
      });

      expect(result.products.facets.category).toEqual([
        { value: 'لباس', count: 5 },
        { value: 'کفش', count: 3 },
      ]);
      expect(result.products.facets.tags).toEqual([
        { value: 'زنانه', count: 4 },
        { value: 'مردانه', count: 2 },
      ]);
    });
  });
});
