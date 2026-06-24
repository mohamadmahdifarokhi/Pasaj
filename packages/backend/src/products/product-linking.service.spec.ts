import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { ProductsService } from './products.service';
import { Product } from '../schemas/product.schema';
import { Content } from '../schemas/content.schema';
import { ProductIndexingService } from './product-indexing.service';

describe('ProductsService - Product-Content Linking', () => {
  let service: ProductsService;
  let productModel: any;
  let contentModel: any;

  const mockUserId = new Types.ObjectId();
  const mockProductId = new Types.ObjectId();
  const mockContentId = new Types.ObjectId();
  const otherUserId = new Types.ObjectId();

  beforeEach(async () => {
    productModel = {
      findById: jest.fn(),
      updateMany: jest.fn(),
      findByIdAndDelete: jest.fn(),
    };

    contentModel = {
      findById: jest.fn(),
      find: jest.fn(),
      updateMany: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: getModelToken(Product.name),
          useValue: productModel,
        },
        {
          provide: getModelToken(Content.name),
          useValue: contentModel,
        },
        {
          provide: ProductIndexingService,
          useValue: {
            indexProduct: jest.fn().mockResolvedValue(undefined),
            updateProductIndex: jest.fn().mockResolvedValue(undefined),
            removeProductFromIndex: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  describe('linkToContent', () => {
    it('should successfully link a product to content with timestamp', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: mockUserId,
        name: 'Test Product',
        linkedContent: [],
        save: jest.fn().mockResolvedValue(true),
      };

      const mockContent = {
        _id: mockContentId,
        userId: mockUserId,
        type: 'video',
        title: 'Test Video',
        products: [],
        save: jest.fn().mockResolvedValue(true),
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      contentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent),
      });

      const linkDto = {
        contentId: mockContentId.toString(),
        timestamp: 30,
      };

      const result = await service.linkToContent(
        mockProductId.toString(),
        mockUserId.toString(),
        linkDto,
      );

      expect(result.product).toBe(mockProduct);
      expect(result.content).toBe(mockContent);
      expect(mockContent.products).toHaveLength(1);
      expect(mockContent.products[0].productId.toString()).toBe(mockProductId.toString());
      expect(mockContent.products[0].timestamp).toBe(30);
      expect(mockProduct.linkedContent).toHaveLength(1);
      expect(mockProduct.linkedContent[0].toString()).toBe(mockContentId.toString());
      expect(mockContent.save).toHaveBeenCalled();
      expect(mockProduct.save).toHaveBeenCalled();
    });

    it('should successfully link a product to content with position', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: mockUserId,
        name: 'Test Product',
        linkedContent: [],
        save: jest.fn().mockResolvedValue(true),
      };

      const mockContent = {
        _id: mockContentId,
        userId: mockUserId,
        type: 'image',
        title: 'Test Image',
        products: [],
        save: jest.fn().mockResolvedValue(true),
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      contentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent),
      });

      const linkDto = {
        contentId: mockContentId.toString(),
        position: { x: 0.5, y: 0.3 },
      };

      const result = await service.linkToContent(
        mockProductId.toString(),
        mockUserId.toString(),
        linkDto,
      );

      expect(result.product).toBe(mockProduct);
      expect(result.content).toBe(mockContent);
      expect(mockContent.products).toHaveLength(1);
      expect(mockContent.products[0].position).toEqual({ x: 0.5, y: 0.3 });
    });

    it('should throw BadRequestException if product ID is invalid', async () => {
      const linkDto = {
        contentId: mockContentId.toString(),
      };

      await expect(
        service.linkToContent('invalid-id', mockUserId.toString(), linkDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if content ID is invalid', async () => {
      const linkDto = {
        contentId: 'invalid-id',
      };

      await expect(
        service.linkToContent(mockProductId.toString(), mockUserId.toString(), linkDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if product does not exist', async () => {
      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      const linkDto = {
        contentId: mockContentId.toString(),
      };

      await expect(
        service.linkToContent(mockProductId.toString(), mockUserId.toString(), linkDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if content does not exist', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: mockUserId,
        linkedContent: [],
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      contentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      const linkDto = {
        contentId: mockContentId.toString(),
      };

      await expect(
        service.linkToContent(mockProductId.toString(), mockUserId.toString(), linkDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if product does not belong to user', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: otherUserId,
        linkedContent: [],
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      const linkDto = {
        contentId: mockContentId.toString(),
      };

      await expect(
        service.linkToContent(mockProductId.toString(), mockUserId.toString(), linkDto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException if content does not belong to user', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: mockUserId,
        linkedContent: [],
      };

      const mockContent = {
        _id: mockContentId,
        userId: otherUserId,
        products: [],
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      contentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent),
      });

      const linkDto = {
        contentId: mockContentId.toString(),
      };

      await expect(
        service.linkToContent(mockProductId.toString(), mockUserId.toString(), linkDto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException if content already has 20 products', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: mockUserId,
        linkedContent: [],
      };

      // Create 20 existing products
      const existingProducts = Array.from({ length: 20 }, (_, i) => ({
        productId: new Types.ObjectId(),
      }));

      const mockContent = {
        _id: mockContentId,
        userId: mockUserId,
        products: existingProducts,
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      contentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent),
      });

      const linkDto = {
        contentId: mockContentId.toString(),
      };

      await expect(
        service.linkToContent(mockProductId.toString(), mockUserId.toString(), linkDto),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.linkToContent(mockProductId.toString(), mockUserId.toString(), linkDto),
      ).rejects.toThrow('هر محتوا حداکثر می‌تواند ۲۰ محصول داشته باشد');
    });

    it('should throw BadRequestException if product is already linked to content', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: mockUserId,
        linkedContent: [mockContentId],
      };

      const mockContent = {
        _id: mockContentId,
        userId: mockUserId,
        products: [{ productId: mockProductId }],
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      contentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent),
      });

      const linkDto = {
        contentId: mockContentId.toString(),
      };

      await expect(
        service.linkToContent(mockProductId.toString(), mockUserId.toString(), linkDto),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.linkToContent(mockProductId.toString(), mockUserId.toString(), linkDto),
      ).rejects.toThrow('این محصول قبلاً به این محتوا متصل شده است');
    });
  });

  describe('unlinkFromContent', () => {
    it('should successfully unlink a product from content', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: mockUserId,
        linkedContent: [mockContentId],
        save: jest.fn().mockResolvedValue(true),
      };

      const mockContent = {
        _id: mockContentId,
        userId: mockUserId,
        products: [{ productId: mockProductId, timestamp: 30 }],
        save: jest.fn().mockResolvedValue(true),
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      contentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent),
      });

      const result = await service.unlinkFromContent(
        mockProductId.toString(),
        mockUserId.toString(),
        mockContentId.toString(),
      );

      expect(result.product).toBe(mockProduct);
      expect(result.content).toBe(mockContent);
      expect(mockContent.products).toHaveLength(0);
      expect(mockProduct.linkedContent).toHaveLength(0);
      expect(mockContent.save).toHaveBeenCalled();
      expect(mockProduct.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException if product does not exist', async () => {
      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.unlinkFromContent(
          mockProductId.toString(),
          mockUserId.toString(),
          mockContentId.toString(),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if product does not belong to user', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: otherUserId,
        linkedContent: [mockContentId],
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      await expect(
        service.unlinkFromContent(
          mockProductId.toString(),
          mockUserId.toString(),
          mockContentId.toString(),
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getLinkedContent', () => {
    it('should return all linked content for a product', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: mockUserId,
        linkedContent: [mockContentId],
      };

      const mockContent = [
        {
          _id: mockContentId,
          userId: mockUserId,
          type: 'video',
          title: 'Test Video',
          products: [{ productId: mockProductId }],
        },
      ];

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      contentModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent),
      });

      const result = await service.getLinkedContent(
        mockProductId.toString(),
        mockUserId.toString(),
      );

      expect(result).toEqual(mockContent);
      expect(contentModel.find).toHaveBeenCalledWith({
        _id: { $in: mockProduct.linkedContent },
      });
    });

    it('should throw NotFoundException if product does not exist', async () => {
      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.getLinkedContent(mockProductId.toString(), mockUserId.toString()),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if product does not belong to user', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: otherUserId,
        linkedContent: [],
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      await expect(
        service.getLinkedContent(mockProductId.toString(), mockUserId.toString()),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('remove - with linked content cleanup', () => {
    it('should remove product links from all linked content when deleting product', async () => {
      const contentId1 = new Types.ObjectId();
      const contentId2 = new Types.ObjectId();

      const mockProduct = {
        _id: mockProductId,
        userId: mockUserId,
        linkedContent: [contentId1, contentId2],
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      productModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      contentModel.updateMany.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 2 }),
      });

      await service.remove(mockProductId.toString(), mockUserId.toString());

      expect(contentModel.updateMany).toHaveBeenCalledWith(
        { _id: { $in: [contentId1, contentId2] } },
        { $pull: { products: { productId: mockProductId } } },
      );
      expect(productModel.findByIdAndDelete).toHaveBeenCalledWith(mockProductId.toString());
    });

    it('should delete product even if it has no linked content', async () => {
      const mockProduct = {
        _id: mockProductId,
        userId: mockUserId,
        linkedContent: [],
      };

      productModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      productModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      await service.remove(mockProductId.toString(), mockUserId.toString());

      expect(contentModel.updateMany).not.toHaveBeenCalled();
      expect(productModel.findByIdAndDelete).toHaveBeenCalledWith(mockProductId.toString());
    });
  });
});
