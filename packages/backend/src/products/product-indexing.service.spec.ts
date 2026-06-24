import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { Queue } from 'bull';
import { ProductIndexingService, ProductIndexDocument } from './product-indexing.service';
import { TypesenseService } from '../search/typesense.service';
import { Types } from 'mongoose';

/**
 * Unit tests for ProductIndexingService
 * Requirements: 7.1
 */
describe('ProductIndexingService', () => {
  let service: ProductIndexingService;
  let typesenseService: jest.Mocked<TypesenseService>;
  let indexingQueue: jest.Mocked<Queue>;

  const mockTypesenseService = {
    indexProduct: jest.fn(),
    deleteProduct: jest.fn(),
  };

  const mockQueue = {
    add: jest.fn().mockResolvedValue({ id: 'job-1' }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductIndexingService,
        {
          provide: TypesenseService,
          useValue: mockTypesenseService,
        },
        {
          provide: getQueueToken('product-indexing'),
          useValue: mockQueue,
        },
      ],
    }).compile();

    service = module.get<ProductIndexingService>(ProductIndexingService);
    typesenseService = module.get(TypesenseService);
    indexingQueue = module.get(getQueueToken('product-indexing'));
  });

  function makeProduct(overrides: Partial<any> = {}): any {
    const id = new Types.ObjectId();
    const userId = new Types.ObjectId();
    return {
      _id: id,
      userId,
      name: 'پیراهن مردانه',
      description: 'پیراهن مردانه با کیفیت بالا',
      price: 500000,
      category: 'پوشاک',
      tags: ['مردانه', 'پیراهن'],
      status: 'active',
      sku: 'SKU-001',
      ...overrides,
    };
  }

  const mockProductDoc: ProductIndexDocument = {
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

  // ─── scheduleIndex ──────────────────────────────────────────────────────────

  describe('scheduleIndex', () => {
    it('should enqueue an upsert job with the product document', async () => {
      await service.scheduleIndex(mockProductDoc);

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'upsert',
        { product: mockProductDoc },
        expect.objectContaining({
          attempts: 3,
          removeOnComplete: true,
        }),
      );
    });

    it('should enqueue with exponential backoff retry config', async () => {
      await service.scheduleIndex(mockProductDoc);

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'upsert',
        expect.any(Object),
        expect.objectContaining({
          backoff: { type: 'exponential', delay: 2000 },
        }),
      );
    });

    it('should support product with Persian name, description, and tags', async () => {
      const persianProduct: ProductIndexDocument = {
        id: 'product-fa-1',
        userId: 'user-1',
        name: 'کفش ورزشی',
        description: 'کفش ورزشی مناسب برای دویدن',
        price: 1200000,
        category: 'کفش',
        tags: ['ورزشی', 'دویدن'],
        status: 'active',
      };

      await service.scheduleIndex(persianProduct);

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'upsert',
        { product: persianProduct },
        expect.any(Object),
      );
    });

    it('should support product without optional sku field', async () => {
      const productWithoutSku: ProductIndexDocument = {
        id: 'product-no-sku',
        userId: 'user-1',
        name: 'محصول بدون SKU',
        description: 'توضیحات محصول',
        price: 100000,
        category: 'عمومی',
        tags: [],
        status: 'draft',
      };

      await service.scheduleIndex(productWithoutSku);

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'upsert',
        { product: productWithoutSku },
        expect.any(Object),
      );
    });
  });

  // ─── scheduleDelete ─────────────────────────────────────────────────────────

  describe('scheduleDelete', () => {
    it('should enqueue a delete job with the product ID', async () => {
      await service.scheduleDelete('product-123');

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'delete',
        { productId: 'product-123' },
        expect.objectContaining({
          attempts: 3,
          removeOnComplete: true,
        }),
      );
    });

    it('should enqueue with exponential backoff retry config', async () => {
      await service.scheduleDelete('product-456');

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'delete',
        expect.any(Object),
        expect.objectContaining({
          backoff: { type: 'exponential', delay: 2000 },
        }),
      );
    });
  });

  // ─── indexNow ───────────────────────────────────────────────────────────────

  describe('indexNow', () => {
    it('should call TypesenseService.indexProduct with the product document', async () => {
      mockTypesenseService.indexProduct.mockResolvedValue(undefined);

      await service.indexNow(mockProductDoc);

      expect(typesenseService.indexProduct).toHaveBeenCalledWith({
        id: mockProductDoc.id,
        userId: mockProductDoc.userId,
        name: mockProductDoc.name,
        description: mockProductDoc.description,
        price: mockProductDoc.price,
        category: mockProductDoc.category,
        tags: mockProductDoc.tags,
        status: mockProductDoc.status,
        sku: mockProductDoc.sku,
      });
    });

    it('should propagate errors from TypesenseService', async () => {
      mockTypesenseService.indexProduct.mockRejectedValueOnce(
        new Error('Typesense unavailable'),
      );

      await expect(service.indexNow(mockProductDoc)).rejects.toThrow(
        'Typesense unavailable',
      );
    });

    it('should index product with Persian text fields', async () => {
      mockTypesenseService.indexProduct.mockResolvedValue(undefined);

      const persianProduct: ProductIndexDocument = {
        id: 'product-fa-2',
        userId: 'user-2',
        name: 'لباس زنانه',
        description: 'لباس زنانه شیک و مدرن',
        price: 800000,
        category: 'پوشاک زنانه',
        tags: ['زنانه', 'شیک'],
        status: 'active',
      };

      await service.indexNow(persianProduct);

      expect(typesenseService.indexProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'product-fa-2',
          name: 'لباس زنانه',
          description: 'لباس زنانه شیک و مدرن',
          category: 'پوشاک زنانه',
          tags: ['زنانه', 'شیک'],
        }),
      );
    });

    it('should pass price as a numeric value for faceting', async () => {
      mockTypesenseService.indexProduct.mockResolvedValue(undefined);

      await service.indexNow(mockProductDoc);

      const call = typesenseService.indexProduct.mock.calls[0][0];
      expect(typeof call.price).toBe('number');
      expect(call.price).toBe(500000);
    });
  });

  // ─── deleteNow ──────────────────────────────────────────────────────────────

  describe('deleteNow', () => {
    it('should call TypesenseService.deleteProduct with the product ID', async () => {
      mockTypesenseService.deleteProduct.mockResolvedValue(undefined);

      await service.deleteNow('product-123');

      expect(typesenseService.deleteProduct).toHaveBeenCalledWith('product-123');
    });

    it('should propagate errors from TypesenseService', async () => {
      mockTypesenseService.deleteProduct.mockRejectedValueOnce(
        new Error('Delete failed'),
      );

      await expect(service.deleteNow('product-123')).rejects.toThrow(
        'Delete failed',
      );
    });
  });

  // ─── indexProduct (from ProductDocument) ────────────────────────────────────

  describe('indexProduct', () => {
    it('should call typesenseService.indexProduct with correct fields via indexNow', async () => {
      const product = makeProduct();
      mockTypesenseService.indexProduct.mockResolvedValue(undefined);

      await service.indexProduct(product);

      expect(typesenseService.indexProduct).toHaveBeenCalledWith({
        id: product._id.toString(),
        userId: product.userId.toString(),
        name: product.name,
        description: product.description,
        price: product.price,
        category: product.category,
        tags: product.tags,
        status: product.status,
        sku: product.sku,
      });
    });

    it('should index product with Persian name and description', async () => {
      const product = makeProduct({
        name: 'کفش ورزشی',
        description: 'کفش ورزشی مناسب برای دویدن',
        category: 'کفش',
        tags: ['ورزشی', 'دویدن'],
      });
      mockTypesenseService.indexProduct.mockResolvedValue(undefined);

      await service.indexProduct(product);

      const call = typesenseService.indexProduct.mock.calls[0][0];
      expect(call.name).toBe('کفش ورزشی');
      expect(call.description).toBe('کفش ورزشی مناسب برای دویدن');
      expect(call.category).toBe('کفش');
      expect(call.tags).toEqual(['ورزشی', 'دویدن']);
    });

    it('should index product price as a numeric field for faceting', async () => {
      const product = makeProduct({ price: 1200000 });
      mockTypesenseService.indexProduct.mockResolvedValue(undefined);

      await service.indexProduct(product);

      const call = typesenseService.indexProduct.mock.calls[0][0];
      expect(typeof call.price).toBe('number');
      expect(call.price).toBe(1200000);
    });

    it('should use empty array for tags when product has no tags', async () => {
      const product = makeProduct({ tags: undefined });
      mockTypesenseService.indexProduct.mockResolvedValue(undefined);

      await service.indexProduct(product);

      const call = typesenseService.indexProduct.mock.calls[0][0];
      expect(call.tags).toEqual([]);
    });

    it('should not throw when typesenseService.indexProduct fails', async () => {
      const product = makeProduct();
      mockTypesenseService.indexProduct.mockRejectedValue(
        new Error('Typesense connection error'),
      );

      // Should not throw — indexing failures are non-fatal
      await expect(service.indexProduct(product)).resolves.toBeUndefined();
    });
  });

  // ─── updateProductIndex ─────────────────────────────────────────────────────

  describe('updateProductIndex', () => {
    it('should schedule an index upsert via the queue', async () => {
      const product = makeProduct();

      await service.updateProductIndex(product);

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'upsert',
        expect.objectContaining({
          product: expect.objectContaining({
            id: product._id.toString(),
          }),
        }),
        expect.any(Object),
      );
    });
  });

  // ─── removeProductFromIndex ─────────────────────────────────────────────────

  describe('removeProductFromIndex', () => {
    it('should schedule a delete via the queue', async () => {
      const productId = new Types.ObjectId().toString();

      await service.removeProductFromIndex(productId);

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'delete',
        { productId },
        expect.any(Object),
      );
    });

    it('should not throw when queue add fails', async () => {
      const productId = new Types.ObjectId().toString();
      mockQueue.add.mockRejectedValueOnce(new Error('Queue error'));

      // Should not throw — removal failures are non-fatal
      await expect(
        service.removeProductFromIndex(productId),
      ).resolves.toBeUndefined();
    });
  });

  // ─── bulkIndexProducts ──────────────────────────────────────────────────────

  describe('bulkIndexProducts', () => {
    it('should schedule index for all products in the array', async () => {
      const products = [makeProduct(), makeProduct(), makeProduct()];

      await service.bulkIndexProducts(products);

      expect(indexingQueue.add).toHaveBeenCalledTimes(3);
    });

    it('should complete even when some products fail to schedule', async () => {
      const products = [makeProduct(), makeProduct()];
      mockQueue.add
        .mockResolvedValueOnce({ id: 'job-1' })
        .mockRejectedValueOnce(new Error('Queue error'));

      // Should not throw even with partial failures
      await expect(service.bulkIndexProducts(products)).resolves.toBeUndefined();
    });

    it('should handle empty product array', async () => {
      await service.bulkIndexProducts([]);
      expect(indexingQueue.add).not.toHaveBeenCalled();
    });
  });
});
