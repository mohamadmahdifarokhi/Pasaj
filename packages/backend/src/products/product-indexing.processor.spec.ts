import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bull';
import { ProductIndexingProcessor } from './product-indexing.processor';
import { TypesenseService } from '../search/typesense.service';
import { ProductIndexDocument } from './product-indexing.service';

/**
 * Unit tests for ProductIndexingProcessor
 * Requirements: 7.1
 */
describe('ProductIndexingProcessor', () => {
  let processor: ProductIndexingProcessor;
  let typesenseService: jest.Mocked<TypesenseService>;

  const mockProduct: ProductIndexDocument = {
    id: 'product-123',
    userId: 'user-456',
    name: 'پیراهن مردانه',
    description: 'پیراهن مردانه با کیفیت بالا',
    price: 500000,
    category: 'پوشاک',
    tags: ['مردانه', 'پیراهن'],
    status: 'active',
    sku: 'SKU-001',
  };

  beforeEach(async () => {
    const mockTypesenseService = {
      indexProduct: jest.fn().mockResolvedValue(undefined),
      deleteProduct: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductIndexingProcessor,
        {
          provide: TypesenseService,
          useValue: mockTypesenseService,
        },
      ],
    }).compile();

    processor = module.get<ProductIndexingProcessor>(ProductIndexingProcessor);
    typesenseService = module.get(TypesenseService);
  });

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  // ─── handleUpsert ───────────────────────────────────────────────────────────

  describe('handleUpsert', () => {
    it('should call TypesenseService.indexProduct with the product document', async () => {
      const job = { data: { product: mockProduct } } as Job<{ product: ProductIndexDocument }>;

      await processor.handleUpsert(job);

      expect(typesenseService.indexProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          id: mockProduct.id,
          userId: mockProduct.userId,
          name: mockProduct.name,
          description: mockProduct.description,
          price: mockProduct.price,
          category: mockProduct.category,
          tags: mockProduct.tags,
          status: mockProduct.status,
          sku: mockProduct.sku,
        }),
      );
    });

    it('should index product with Persian text fields correctly', async () => {
      const persianProduct: ProductIndexDocument = {
        id: 'product-fa-1',
        userId: 'user-1',
        name: 'کفش ورزشی نایک',
        description: 'کفش ورزشی مناسب برای دویدن و پیاده‌روی',
        price: 2500000,
        category: 'کفش ورزشی',
        tags: ['نایک', 'ورزشی', 'دویدن'],
        status: 'active',
      };

      const job = { data: { product: persianProduct } } as Job<{ product: ProductIndexDocument }>;

      await processor.handleUpsert(job);

      expect(typesenseService.indexProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'کفش ورزشی نایک',
          description: 'کفش ورزشی مناسب برای دویدن و پیاده‌روی',
          category: 'کفش ورزشی',
          tags: ['نایک', 'ورزشی', 'دویدن'],
        }),
      );
    });

    it('should pass price as numeric for faceting support', async () => {
      const job = { data: { product: mockProduct } } as Job<{ product: ProductIndexDocument }>;

      await processor.handleUpsert(job);

      const call = typesenseService.indexProduct.mock.calls[0][0];
      expect(typeof call.price).toBe('number');
      expect(call.price).toBe(500000);
    });

    it('should propagate errors from TypesenseService', async () => {
      typesenseService.indexProduct.mockRejectedValueOnce(new Error('Typesense error'));

      const job = { data: { product: mockProduct } } as Job<{ product: ProductIndexDocument }>;

      await expect(processor.handleUpsert(job)).rejects.toThrow('Typesense error');
    });

    it('should handle product without optional sku', async () => {
      const productWithoutSku: ProductIndexDocument = {
        id: 'product-no-sku',
        userId: 'user-1',
        name: 'محصول بدون SKU',
        description: 'توضیحات',
        price: 100000,
        category: 'عمومی',
        tags: [],
        status: 'draft',
      };

      const job = { data: { product: productWithoutSku } } as Job<{ product: ProductIndexDocument }>;

      await processor.handleUpsert(job);

      expect(typesenseService.indexProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'product-no-sku',
          sku: undefined,
        }),
      );
    });
  });

  // ─── handleDelete ───────────────────────────────────────────────────────────

  describe('handleDelete', () => {
    it('should call TypesenseService.deleteProduct with the product ID', async () => {
      const job = { data: { productId: 'product-123' } } as Job<{ productId: string }>;

      await processor.handleDelete(job);

      expect(typesenseService.deleteProduct).toHaveBeenCalledWith('product-123');
    });

    it('should propagate errors from TypesenseService', async () => {
      typesenseService.deleteProduct.mockRejectedValueOnce(new Error('Delete error'));

      const job = { data: { productId: 'product-123' } } as Job<{ productId: string }>;

      await expect(processor.handleDelete(job)).rejects.toThrow('Delete error');
    });
  });
});
