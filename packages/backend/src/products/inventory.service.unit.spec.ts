import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { Product } from '../schemas/product.schema';
import { InventoryChange } from '../schemas/inventory-change.schema';

describe('InventoryService', () => {
  let service: InventoryService;

  const ownerId = new Types.ObjectId();

  const makeProduct = (inventoryOverride?: Partial<Product['inventory']>) => {
    const product: any = {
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
        tracked: true,
        quantity: 10,
        allowBackorder: false,
        ...inventoryOverride,
      },
      analytics: { views: 0, clicks: 0, conversionRate: 0 },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    product.save = jest.fn().mockResolvedValue(product);
    return product;
  };

  const mockProductModel = {
    findById: jest.fn(),
  };

  const mockInventoryChangeModel = {
    find: jest.fn(),
    create: jest.fn().mockResolvedValue({}),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: getModelToken(Product.name), useValue: mockProductModel },
        {
          provide: getModelToken(InventoryChange.name),
          useValue: mockInventoryChangeModel,
        },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ─── adjustStock ────────────────────────────────────────────────────────────

  describe('adjustStock', () => {
    it('should increase stock by positive delta', async () => {
      const product = makeProduct({ tracked: true, quantity: 10, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      const result = await service.adjustStock(
        product._id.toString(),
        ownerId.toString(),
        { delta: 5, reason: 'restock' },
      );

      expect(product.inventory.quantity).toBe(15);
      expect(product.save).toHaveBeenCalled();
      expect(mockInventoryChangeModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          delta: 5,
          previousQuantity: 10,
          newQuantity: 15,
          reason: 'restock',
        }),
      );
    });

    it('should decrease stock by negative delta', async () => {
      const product = makeProduct({ tracked: true, quantity: 10, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await service.adjustStock(
        product._id.toString(),
        ownerId.toString(),
        { delta: -3, reason: 'sale' },
      );

      expect(product.inventory.quantity).toBe(7);
      expect(mockInventoryChangeModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          delta: -3,
          previousQuantity: 10,
          newQuantity: 7,
          reason: 'sale',
        }),
      );
    });

    it('should prevent negative inventory when allowBackorder is false', async () => {
      const product = makeProduct({ tracked: true, quantity: 5, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.adjustStock(product._id.toString(), ownerId.toString(), {
          delta: -10,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(product.save).not.toHaveBeenCalled();
      expect(mockInventoryChangeModel.create).not.toHaveBeenCalled();
    });

    it('should allow going to zero when allowBackorder is false', async () => {
      const product = makeProduct({ tracked: true, quantity: 5, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await service.adjustStock(product._id.toString(), ownerId.toString(), {
        delta: -5,
      });

      expect(product.inventory.quantity).toBe(0);
    });

    it('should clamp to 0 when allowBackorder is true and delta exceeds quantity', async () => {
      const product = makeProduct({ tracked: true, quantity: 3, allowBackorder: true });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await service.adjustStock(product._id.toString(), ownerId.toString(), {
        delta: -10,
      });

      // Clamped to 0, not -7
      expect(product.inventory.quantity).toBe(0);
    });

    it('should throw BadRequestException when delta is zero', async () => {
      const product = makeProduct();
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.adjustStock(product._id.toString(), ownerId.toString(), {
          delta: 0,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when tracking is disabled', async () => {
      const product = makeProduct({ tracked: false, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.adjustStock(product._id.toString(), ownerId.toString(), {
          delta: 5,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.adjustStock(new Types.ObjectId().toString(), ownerId.toString(), {
          delta: 5,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when product belongs to a different user', async () => {
      const product = makeProduct();
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.adjustStock(
          product._id.toString(),
          new Types.ObjectId().toString(),
          { delta: 5 },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for invalid productId', async () => {
      await expect(
        service.adjustStock('bad-id', ownerId.toString(), { delta: 5 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── setStock ───────────────────────────────────────────────────────────────

  describe('setStock', () => {
    it('should set stock to the given quantity', async () => {
      const product = makeProduct({ tracked: true, quantity: 10, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await service.setStock(product._id.toString(), ownerId.toString(), {
        quantity: 25,
        reason: 'restock',
      });

      expect(product.inventory.quantity).toBe(25);
      expect(mockInventoryChangeModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          delta: 15,
          previousQuantity: 10,
          newQuantity: 25,
          reason: 'restock',
        }),
      );
    });

    it('should not record a change when quantity is unchanged', async () => {
      const product = makeProduct({ tracked: true, quantity: 10, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await service.setStock(product._id.toString(), ownerId.toString(), {
        quantity: 10,
      });

      expect(mockInventoryChangeModel.create).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when quantity is negative', async () => {
      const product = makeProduct();
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.setStock(product._id.toString(), ownerId.toString(), {
          quantity: -1,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when tracking is disabled', async () => {
      const product = makeProduct({ tracked: false, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.setStock(product._id.toString(), ownerId.toString(), {
          quantity: 5,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.setStock(new Types.ObjectId().toString(), ownerId.toString(), {
          quantity: 5,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when product belongs to a different user', async () => {
      const product = makeProduct();
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.setStock(
          product._id.toString(),
          new Types.ObjectId().toString(),
          { quantity: 5 },
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── getInventoryHistory ────────────────────────────────────────────────────

  describe('getInventoryHistory', () => {
    it('should return inventory change history', async () => {
      const product = makeProduct();
      const changes = [
        {
          _id: new Types.ObjectId(),
          productId: product._id,
          userId: ownerId,
          delta: 5,
          previousQuantity: 10,
          newQuantity: 15,
          reason: 'restock',
          createdAt: new Date(),
        },
      ];

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });
      mockInventoryChangeModel.find.mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(changes),
      });

      const result = await service.getInventoryHistory(
        product._id.toString(),
        ownerId.toString(),
      );

      expect(result).toHaveLength(1);
      expect(result[0].delta).toBe(5);
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.getInventoryHistory(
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
        service.getInventoryHistory(
          product._id.toString(),
          new Types.ObjectId().toString(),
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── enableTracking ─────────────────────────────────────────────────────────

  describe('enableTracking', () => {
    it('should enable tracking and set initial quantity', async () => {
      const product = makeProduct({ tracked: false, quantity: undefined, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await service.enableTracking(
        product._id.toString(),
        ownerId.toString(),
        20,
        5,
      );

      expect(product.inventory.tracked).toBe(true);
      expect(product.inventory.quantity).toBe(20);
      expect(product.inventory.lowStockThreshold).toBe(5);
      expect(mockInventoryChangeModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          newQuantity: 20,
          reason: 'initial',
        }),
      );
    });

    it('should throw BadRequestException when initialQuantity is negative', async () => {
      const product = makeProduct({ tracked: false, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.enableTracking(product._id.toString(), ownerId.toString(), -1),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.enableTracking(
          new Types.ObjectId().toString(),
          ownerId.toString(),
          10,
        ),
      ).rejects.toThrow(NotFoundException);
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

    it('should return inStock=false when tracked, quantity=0, allowBackorder=false', async () => {
      const product = makeProduct({
        tracked: true,
        quantity: 0,
        allowBackorder: false,
      });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      const status = await service.getInventoryStatus(
        product._id.toString(),
        ownerId.toString(),
      );

      expect(status.inStock).toBe(false);
    });
  });

  // ─── processSale ────────────────────────────────────────────────────────────

  describe('processSale', () => {
    it('should decrease stock by the sold quantity', async () => {
      const product = makeProduct({ tracked: true, quantity: 10, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await service.processSale(product._id.toString(), ownerId.toString(), 3);

      expect(product.inventory.quantity).toBe(7);
      expect(product.save).toHaveBeenCalled();
      expect(mockInventoryChangeModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          delta: -3,
          previousQuantity: 10,
          newQuantity: 7,
          reason: 'sale',
        }),
      );
    });

    it('should allow selling all remaining stock (quantity goes to 0)', async () => {
      const product = makeProduct({ tracked: true, quantity: 5, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await service.processSale(product._id.toString(), ownerId.toString(), 5);

      expect(product.inventory.quantity).toBe(0);
    });

    it('should prevent sale when insufficient stock and allowBackorder is false', async () => {
      const product = makeProduct({ tracked: true, quantity: 3, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.processSale(product._id.toString(), ownerId.toString(), 5),
      ).rejects.toThrow(BadRequestException);

      expect(product.save).not.toHaveBeenCalled();
      expect(mockInventoryChangeModel.create).not.toHaveBeenCalled();
    });

    it('should clamp to 0 when allowBackorder is true and sale exceeds stock', async () => {
      const product = makeProduct({ tracked: true, quantity: 3, allowBackorder: true });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await service.processSale(product._id.toString(), ownerId.toString(), 10);

      expect(product.inventory.quantity).toBe(0);
      expect(mockInventoryChangeModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          delta: -10,
          previousQuantity: 3,
          newQuantity: 0,
          reason: 'sale',
        }),
      );
    });

    it('should throw BadRequestException when quantity is zero', async () => {
      await expect(
        service.processSale(
          new Types.ObjectId().toString(),
          ownerId.toString(),
          0,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when quantity is negative', async () => {
      await expect(
        service.processSale(
          new Types.ObjectId().toString(),
          ownerId.toString(),
          -1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when quantity is not an integer', async () => {
      await expect(
        service.processSale(
          new Types.ObjectId().toString(),
          ownerId.toString(),
          2.5,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when tracking is disabled', async () => {
      const product = makeProduct({ tracked: false, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.processSale(product._id.toString(), ownerId.toString(), 1),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.processSale(
          new Types.ObjectId().toString(),
          ownerId.toString(),
          1,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when product belongs to a different user', async () => {
      const product = makeProduct();
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.processSale(
          product._id.toString(),
          new Types.ObjectId().toString(),
          1,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should include custom note in the inventory change', async () => {
      const product = makeProduct({ tracked: true, quantity: 10, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await service.processSale(
        product._id.toString(),
        ownerId.toString(),
        2,
        'سفارش شماره ۱۲۳',
      );

      expect(mockInventoryChangeModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          note: 'سفارش شماره ۱۲۳',
        }),
      );
    });
  });

  // ─── processReturn ──────────────────────────────────────────────────────────

  describe('processReturn', () => {
    it('should increase stock by the returned quantity', async () => {
      const product = makeProduct({ tracked: true, quantity: 5, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await service.processReturn(product._id.toString(), ownerId.toString(), 3);

      expect(product.inventory.quantity).toBe(8);
      expect(product.save).toHaveBeenCalled();
      expect(mockInventoryChangeModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          delta: 3,
          previousQuantity: 5,
          newQuantity: 8,
          reason: 'return',
        }),
      );
    });

    it('should throw BadRequestException when quantity is zero', async () => {
      await expect(
        service.processReturn(
          new Types.ObjectId().toString(),
          ownerId.toString(),
          0,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when quantity is negative', async () => {
      await expect(
        service.processReturn(
          new Types.ObjectId().toString(),
          ownerId.toString(),
          -1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when quantity is not an integer', async () => {
      await expect(
        service.processReturn(
          new Types.ObjectId().toString(),
          ownerId.toString(),
          1.5,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when tracking is disabled', async () => {
      const product = makeProduct({ tracked: false, allowBackorder: false });
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.processReturn(product._id.toString(), ownerId.toString(), 1),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.processReturn(
          new Types.ObjectId().toString(),
          ownerId.toString(),
          1,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when product belongs to a different user', async () => {
      const product = makeProduct();
      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(product),
      });

      await expect(
        service.processReturn(
          product._id.toString(),
          new Types.ObjectId().toString(),
          1,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
