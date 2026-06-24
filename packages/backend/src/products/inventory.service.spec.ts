import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { Product, ProductDocument } from '../schemas/product.schema';
import { Content, ContentDocument } from '../schemas/content.schema';
import { ProductIndexingService } from './product-indexing.service';

describe('ProductsService - Inventory', () => {
  let service: ProductsService;

  const ownerId = new Types.ObjectId();

  const makeProduct = (inventoryOverride?: Partial<Product['inventory']>) => ({
    _id: new Types.ObjectId(),
    userId: ownerId,
    name: 'Test Product',
    description: 'Test Description',
    price: 100,
    currency: 'IRR',
    category: 'Test Category',
    status: 'draft',
    images: [],
    tags: [],
    variants: [],
    linkedContent: [],
    externalLinks: [],
    inventory: {
      tracked: false,
      allowBackorder: false,
      ...inventoryOverride,
    },
    analytics: { views: 0, clicks: 0, conversionRate: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
    save: jest.fn(),
  });

  const mockProductModel = {
    findById: jest.fn(),
  };

  const mockContentModel = {};

  const mockProductIndexingService = {
    indexProduct: jest.fn().mockResolvedValue(undefined),
    deleteProduct: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: getModelToken(Product.name), useValue: mockProductModel },
        { provide: getModelToken(Content.name), useValue: mockContentModel },
        { provide: ProductIndexingService, useValue: mockProductIndexingService },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ─── updateInventory ────────────────────────────────────────────────────────

  describe('updateInventory', () => {
    it('should update inventory fields and save the product', async () => {
      const product = makeProduct();
      const savedProduct = {
        ...product,
        inventory: { tracked: true, quantity: 10, lowStockThreshold: 2, allowBackorder: false },
      };
      product.save.mockResolvedValue(savedProduct);

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      const result = await service.updateInventory(
        product._id.toString(),
        ownerId.toString(),
        { tracked: true, quantity: 10, lowStockThreshold: 2, allowBackorder: false },
      );

      expect(product.save).toHaveBeenCalled();
      expect(result.inventory.tracked).toBe(true);
      expect(result.inventory.quantity).toBe(10);
      expect(result.inventory.lowStockThreshold).toBe(2);
      expect(result.inventory.allowBackorder).toBe(false);
    });

    it('should allow disabling tracking (tracked: false)', async () => {
      const product = makeProduct({ tracked: true, quantity: 5, allowBackorder: false });
      const savedProduct = { ...product, inventory: { tracked: false, allowBackorder: false } };
      product.save.mockResolvedValue(savedProduct);

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      const result = await service.updateInventory(
        product._id.toString(),
        ownerId.toString(),
        { tracked: false, allowBackorder: false },
      );

      expect(result.inventory.tracked).toBe(false);
    });

    it('should throw BadRequestException when tracked=true but quantity is missing', async () => {
      const product = makeProduct();
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.updateInventory(product._id.toString(), ownerId.toString(), {
          tracked: true,
          allowBackorder: false,
          // quantity intentionally omitted
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.updateInventory(
          new Types.ObjectId().toString(),
          ownerId.toString(),
          { tracked: false, allowBackorder: false },
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when product belongs to a different user', async () => {
      const product = makeProduct();
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.updateInventory(
          product._id.toString(),
          new Types.ObjectId().toString(), // different user
          { tracked: false, allowBackorder: false },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for invalid productId', async () => {
      await expect(
        service.updateInventory('bad-id', ownerId.toString(), {
          tracked: false,
          allowBackorder: false,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(
        service.updateInventory(
          new Types.ObjectId().toString(),
          'bad-id',
          { tracked: false, allowBackorder: false },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── getInventoryStatus ─────────────────────────────────────────────────────

  describe('getInventoryStatus', () => {
    it('should return inStock=true and lowStock=false when tracking is disabled', async () => {
      const product = makeProduct({ tracked: false, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      const status = await service.getInventoryStatus(
        product._id.toString(),
        ownerId.toString(),
      );

      expect(status.tracked).toBe(false);
      expect(status.inStock).toBe(true);
      expect(status.lowStock).toBe(false);
    });

    it('should return inStock=true when tracked and quantity > 0', async () => {
      const product = makeProduct({ tracked: true, quantity: 5, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      const status = await service.getInventoryStatus(
        product._id.toString(),
        ownerId.toString(),
      );

      expect(status.inStock).toBe(true);
      expect(status.lowStock).toBe(false);
    });

    it('should return inStock=false when tracked and quantity=0 and allowBackorder=false', async () => {
      const product = makeProduct({ tracked: true, quantity: 0, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      const status = await service.getInventoryStatus(
        product._id.toString(),
        ownerId.toString(),
      );

      expect(status.inStock).toBe(false);
    });

    it('should return inStock=true when tracked, quantity=0, and allowBackorder=true', async () => {
      const product = makeProduct({ tracked: true, quantity: 0, allowBackorder: true });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      const status = await service.getInventoryStatus(
        product._id.toString(),
        ownerId.toString(),
      );

      expect(status.inStock).toBe(true);
    });

    it('should return lowStock=true when quantity <= lowStockThreshold', async () => {
      const product = makeProduct({
        tracked: true,
        quantity: 2,
        lowStockThreshold: 5,
        allowBackorder: false,
      });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      const status = await service.getInventoryStatus(
        product._id.toString(),
        ownerId.toString(),
      );

      expect(status.lowStock).toBe(true);
      expect(status.inStock).toBe(true);
    });

    it('should return lowStock=false when quantity > lowStockThreshold', async () => {
      const product = makeProduct({
        tracked: true,
        quantity: 10,
        lowStockThreshold: 5,
        allowBackorder: false,
      });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      const status = await service.getInventoryStatus(
        product._id.toString(),
        ownerId.toString(),
      );

      expect(status.lowStock).toBe(false);
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.getInventoryStatus(
          new Types.ObjectId().toString(),
          ownerId.toString(),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when product belongs to a different user', async () => {
      const product = makeProduct();
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.getInventoryStatus(
          product._id.toString(),
          new Types.ObjectId().toString(),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for invalid productId', async () => {
      await expect(
        service.getInventoryStatus('bad-id', ownerId.toString()),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(
        service.getInventoryStatus(new Types.ObjectId().toString(), 'bad-id'),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
