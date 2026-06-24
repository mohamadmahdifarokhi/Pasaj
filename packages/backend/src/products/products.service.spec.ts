import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { Product, ProductDocument } from '../schemas/product.schema';
import { Content, ContentDocument } from '../schemas/content.schema';
import { ProductIndexingService } from './product-indexing.service';

describe('ProductsService', () => {
  let service: ProductsService;
  let productModel: Model<ProductDocument>;
  let contentModel: Model<ContentDocument>;

  const mockProduct = {
    _id: new Types.ObjectId(),
    userId: new Types.ObjectId(),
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
    },
    analytics: {
      views: 0,
      clicks: 0,
      conversionRate: 0,
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    save: jest.fn().mockResolvedValue(this),
  };

  const mockContent = {
    _id: new Types.ObjectId(),
    userId: new Types.ObjectId(),
    type: 'video',
    title: 'Test Content',
    source: 'upload',
    media: {
      original: {
        url: 'https://example.com/video.mp4',
        cdnUrl: 'https://cdn.example.com/video.mp4',
        size: 1000000,
      },
      thumbnail: 'https://cdn.example.com/thumb.jpg',
    },
    metadata: {
      resolution: { width: 1920, height: 1080 },
      size: 1000000,
      format: 'mp4',
      duration: 60,
    },
    products: [],
    tags: [],
    status: 'ready',
    visibility: 'public',
    analytics: {
      views: 0,
      uniqueViews: 0,
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    save: jest.fn().mockResolvedValue(this),
  };

  const mockProductModel = {
    new: jest.fn().mockResolvedValue(mockProduct),
    constructor: jest.fn().mockResolvedValue(mockProduct),
    find: jest.fn(),
    findById: jest.fn(),
    findByIdAndDelete: jest.fn(),
    countDocuments: jest.fn(),
    updateMany: jest.fn(),
    exec: jest.fn(),
  };

  const mockContentModel = {
    find: jest.fn(),
    findById: jest.fn(),
    updateMany: jest.fn(),
    exec: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: getModelToken(Product.name),
          useValue: mockProductModel,
        },
        {
          provide: getModelToken(Content.name),
          useValue: mockContentModel,
        },
        {
          provide: ProductIndexingService,
          useValue: {
            indexProduct: jest.fn().mockResolvedValue(undefined),
            updateProductIndex: jest.fn().mockResolvedValue(undefined),
            removeProductFromIndex: jest.fn().mockResolvedValue(undefined),
            bulkIndexProducts: jest.fn().mockResolvedValue(undefined),
            scheduleIndex: jest.fn().mockResolvedValue(undefined),
            scheduleDelete: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
    productModel = module.get<Model<ProductDocument>>(getModelToken(Product.name));
    contentModel = module.get<Model<ContentDocument>>(getModelToken(Content.name));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a new product', async () => {
      const userId = new Types.ObjectId().toString();
      const createProductDto = {
        name: 'Test Product',
        description: 'Test Description',
        price: 100,
        category: 'Test Category',
      };

      const saveMock = jest.fn().mockResolvedValue(mockProduct);

      // Mock the model constructor
      mockProductModel.new = jest.fn().mockImplementation(() => ({
        ...mockProduct,
        save: saveMock,
      }));

      // Override the service's model temporarily
      (service as any).productModel = function(data: any) {
        return {
          ...mockProduct,
          ...data,
          save: saveMock,
        };
      };

      const result = await service.create(userId, createProductDto);

      expect(result).toBeDefined();
      expect(saveMock).toHaveBeenCalled();
    });

    it('should throw BadRequestException for invalid userId', async () => {
      const createProductDto = {
        name: 'Test Product',
        description: 'Test Description',
        price: 100,
        category: 'Test Category',
      };

      await expect(service.create('invalid-id', createProductDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findAll', () => {
    it('should return paginated products', async () => {
      const userId = new Types.ObjectId().toString();
      const products = [mockProduct];

      const execMock = jest.fn().mockResolvedValue(products);
      const sortMock = jest.fn().mockReturnValue({ skip: jest.fn().mockReturnValue({ limit: jest.fn().mockReturnValue({ exec: execMock }) }) });
      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockReturnValue({ exec: jest.fn().mockResolvedValue(1) });

      const result = await service.findAll(userId, 1, 20);

      expect(result).toBeDefined();
      expect(result.products).toEqual(products);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.totalPages).toBe(1);
    });

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(service.findAll('invalid-id', 1, 20)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should filter by status', async () => {
      const userId = new Types.ObjectId().toString();
      const products = [mockProduct];

      const execMock = jest.fn().mockResolvedValue(products);
      const sortMock = jest.fn().mockReturnValue({ skip: jest.fn().mockReturnValue({ limit: jest.fn().mockReturnValue({ exec: execMock }) }) });
      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockReturnValue({ exec: jest.fn().mockResolvedValue(1) });

      await service.findAll(userId, 1, 20, 'active');

      expect(mockProductModel.find).toHaveBeenCalledWith({
        userId: expect.any(Types.ObjectId),
        status: 'active',
      });
    });
  });

  describe('findOne', () => {
    it('should return a product by id', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      const result = await service.findOne(productId, userId);

      expect(result).toEqual(mockProduct);
      expect(mockProductModel.findById).toHaveBeenCalledWith(productId);
    });

    it('should throw NotFoundException if product not found', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = new Types.ObjectId().toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.findOne(productId, userId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException if product belongs to different user', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = mockProduct._id.toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      await expect(service.findOne(productId, userId)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw BadRequestException for invalid productId', async () => {
      const userId = new Types.ObjectId().toString();

      await expect(service.findOne('invalid-id', userId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for invalid userId', async () => {
      const productId = new Types.ObjectId().toString();

      await expect(service.findOne(productId, 'invalid-id')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('update', () => {
    it('should update a product', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const updateProductDto = { name: 'Updated Product' };

      const saveMock = jest.fn().mockResolvedValue({
        ...mockProduct,
        ...updateProductDto,
      });

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockProduct,
          save: saveMock,
        }),
      });

      const result = await service.update(productId, userId, updateProductDto);

      expect(saveMock).toHaveBeenCalled();
    });

    it('should throw NotFoundException if product not found', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = new Types.ObjectId().toString();
      const updateProductDto = { name: 'Updated Product' };

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.update(productId, userId, updateProductDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if product belongs to different user', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = mockProduct._id.toString();
      const updateProductDto = { name: 'Updated Product' };

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      await expect(
        service.update(productId, userId, updateProductDto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for invalid productId', async () => {
      const userId = new Types.ObjectId().toString();
      const updateProductDto = { name: 'Updated Product' };

      await expect(
        service.update('invalid-id', userId, updateProductDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid userId', async () => {
      const productId = new Types.ObjectId().toString();
      const updateProductDto = { name: 'Updated Product' };

      await expect(
        service.update(productId, 'invalid-id', updateProductDto),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should delete a product', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      mockProductModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      await service.remove(productId, userId);

      expect(mockProductModel.findByIdAndDelete).toHaveBeenCalledWith(productId);
    });

    it('should throw NotFoundException if product not found', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = new Types.ObjectId().toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.remove(productId, userId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException if product belongs to different user', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = mockProduct._id.toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      await expect(service.remove(productId, userId)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw BadRequestException for invalid productId', async () => {
      const userId = new Types.ObjectId().toString();

      await expect(service.remove('invalid-id', userId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for invalid userId', async () => {
      const productId = new Types.ObjectId().toString();

      await expect(service.remove(productId, 'invalid-id')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('linkToContent', () => {
    it('should link a product to content with timestamp', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const contentId = mockContent._id.toString();
      const linkProductDto = {
        contentId,
        timestamp: 30,
      };

      const productSaveMock = jest.fn().mockResolvedValue({
        ...mockProduct,
        linkedContent: [new Types.ObjectId(contentId)],
      });

      const contentSaveMock = jest.fn().mockResolvedValue({
        ...mockContent,
        products: [{ productId: new Types.ObjectId(productId), timestamp: 30 }],
      });

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockProduct,
          save: productSaveMock,
        }),
      });

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: mockProduct.userId,
          save: contentSaveMock,
        }),
      });

      const result = await service.linkToContent(productId, userId, linkProductDto);

      expect(result).toBeDefined();
      expect(result.product).toBeDefined();
      expect(result.content).toBeDefined();
      expect(productSaveMock).toHaveBeenCalled();
      expect(contentSaveMock).toHaveBeenCalled();
    });

    it('should link a product to content with position', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const contentId = new Types.ObjectId().toString();
      const linkProductDto = {
        contentId,
        position: { x: 0.5, y: 0.5 },
      };

      const productSaveMock = jest.fn().mockResolvedValue({
        ...mockProduct,
        linkedContent: [new Types.ObjectId(contentId)],
      });

      const contentSaveMock = jest.fn().mockResolvedValue({
        ...mockContent,
        products: [{ productId: new Types.ObjectId(productId), position: { x: 0.5, y: 0.5 } }],
      });

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockProduct,
          save: productSaveMock,
        }),
      });

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: mockProduct.userId,
          products: [], // Empty products array
          save: contentSaveMock,
        }),
      });

      const result = await service.linkToContent(productId, userId, linkProductDto);

      expect(result).toBeDefined();
      expect(productSaveMock).toHaveBeenCalled();
      expect(contentSaveMock).toHaveBeenCalled();
    });

    it('should throw BadRequestException when content has 20 products', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const contentId = mockContent._id.toString();
      const linkProductDto = {
        contentId,
      };

      // Create 20 products
      const products = Array.from({ length: 20 }, (_, i) => ({
        productId: new Types.ObjectId(),
        timestamp: i * 10,
      }));

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: mockProduct.userId,
          products,
        }),
      });

      await expect(
        service.linkToContent(productId, userId, linkProductDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when product already linked', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const contentId = mockContent._id.toString();
      const linkProductDto = {
        contentId,
      };

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: mockProduct.userId,
          products: [{ productId: new Types.ObjectId(productId) }],
        }),
      });

      await expect(
        service.linkToContent(productId, userId, linkProductDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if product not found', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = new Types.ObjectId().toString();
      const contentId = new Types.ObjectId().toString();
      const linkProductDto = {
        contentId,
      };

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.linkToContent(productId, userId, linkProductDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if content not found', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const contentId = new Types.ObjectId().toString();
      const linkProductDto = {
        contentId,
      };

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.linkToContent(productId, userId, linkProductDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if product belongs to different user', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = mockProduct._id.toString();
      const contentId = mockContent._id.toString();
      const linkProductDto = {
        contentId,
      };

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      await expect(
        service.linkToContent(productId, userId, linkProductDto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException if content belongs to different user', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const contentId = mockContent._id.toString();
      const linkProductDto = {
        contentId,
      };

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: new Types.ObjectId(),
        }),
      });

      await expect(
        service.linkToContent(productId, userId, linkProductDto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for invalid productId', async () => {
      const userId = new Types.ObjectId().toString();
      const contentId = new Types.ObjectId().toString();
      const linkProductDto = {
        contentId,
      };

      await expect(
        service.linkToContent('invalid-id', userId, linkProductDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid contentId', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = new Types.ObjectId().toString();
      const linkProductDto = {
        contentId: 'invalid-id',
      };

      await expect(
        service.linkToContent(productId, userId, linkProductDto),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('unlinkFromContent', () => {
    it('should unlink a product from content', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const contentId = mockContent._id.toString();

      const productSaveMock = jest.fn().mockResolvedValue({
        ...mockProduct,
        linkedContent: [],
      });

      const contentSaveMock = jest.fn().mockResolvedValue({
        ...mockContent,
        products: [],
      });

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockProduct,
          linkedContent: [new Types.ObjectId(contentId)],
          save: productSaveMock,
        }),
      });

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: mockProduct.userId,
          products: [{ productId: new Types.ObjectId(productId) }],
          save: contentSaveMock,
        }),
      });

      const result = await service.unlinkFromContent(productId, userId, contentId);

      expect(result).toBeDefined();
      expect(result.product).toBeDefined();
      expect(result.content).toBeDefined();
      expect(productSaveMock).toHaveBeenCalled();
      expect(contentSaveMock).toHaveBeenCalled();
    });

    it('should throw NotFoundException if product not found', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = new Types.ObjectId().toString();
      const contentId = new Types.ObjectId().toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.unlinkFromContent(productId, userId, contentId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if content not found', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const contentId = new Types.ObjectId().toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.unlinkFromContent(productId, userId, contentId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if product belongs to different user', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = mockProduct._id.toString();
      const contentId = mockContent._id.toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      await expect(
        service.unlinkFromContent(productId, userId, contentId),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException if content belongs to different user', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const contentId = mockContent._id.toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: new Types.ObjectId(),
        }),
      });

      await expect(
        service.unlinkFromContent(productId, userId, contentId),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for invalid productId', async () => {
      const userId = new Types.ObjectId().toString();
      const contentId = new Types.ObjectId().toString();

      await expect(
        service.unlinkFromContent('invalid-id', userId, contentId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid contentId', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = new Types.ObjectId().toString();

      await expect(
        service.unlinkFromContent(productId, userId, 'invalid-id'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getLinkedContent', () => {
    it('should return all linked content for a product', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const contentId = mockContent._id.toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockProduct,
          linkedContent: [new Types.ObjectId(contentId)],
        }),
      });

      mockContentModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([mockContent]),
      });

      const result = await service.getLinkedContent(productId, userId);

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(1);
      expect(mockContentModel.find).toHaveBeenCalledWith({
        _id: { $in: expect.any(Array) },
      });
    });

    it('should return empty array if no linked content', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockProduct,
          linkedContent: [],
        }),
      });

      mockContentModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([]),
      });

      const result = await service.getLinkedContent(productId, userId);

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(0);
    });

    it('should throw NotFoundException if product not found', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = new Types.ObjectId().toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.getLinkedContent(productId, userId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if product belongs to different user', async () => {
      const userId = new Types.ObjectId().toString();
      const productId = mockProduct._id.toString();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      await expect(
        service.getLinkedContent(productId, userId),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for invalid productId', async () => {
      const userId = new Types.ObjectId().toString();

      await expect(
        service.getLinkedContent('invalid-id', userId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid userId', async () => {
      const productId = new Types.ObjectId().toString();

      await expect(
        service.getLinkedContent(productId, 'invalid-id'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove - with linked content cleanup', () => {
    it('should remove product links from all linked content when deleting product', async () => {
      const userId = mockProduct.userId.toString();
      const productId = mockProduct._id.toString();
      const contentId1 = new Types.ObjectId();
      const contentId2 = new Types.ObjectId();

      mockProductModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockProduct,
          linkedContent: [contentId1, contentId2],
        }),
      });

      mockContentModel.updateMany.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 2 }),
      });

      mockProductModel.findByIdAndDelete.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockProduct),
      });

      await service.remove(productId, userId);

      expect(mockContentModel.updateMany).toHaveBeenCalledWith(
        { _id: { $in: [contentId1, contentId2] } },
        { $pull: { products: { productId: new Types.ObjectId(productId) } } },
      );
      expect(mockProductModel.findByIdAndDelete).toHaveBeenCalledWith(productId);
    });
  });

  describe('reorderProducts', () => {
    it('should reorder products on a content item', async () => {
      const userId = mockContent.userId.toString();
      const contentId = mockContent._id.toString();
      const product1Id = new Types.ObjectId();
      const product2Id = new Types.ObjectId();
      const product3Id = new Types.ObjectId();

      const contentWithProducts = {
        ...mockContent,
        userId: mockContent.userId,
        products: [
          { productId: product1Id, timestamp: 10 },
          { productId: product2Id, position: { x: 0.5, y: 0.5 } },
          { productId: product3Id, timestamp: 30 },
        ],
        save: jest.fn().mockResolvedValue({
          ...mockContent,
          products: [
            { productId: product3Id, timestamp: 30 },
            { productId: product1Id, timestamp: 10 },
            { productId: product2Id, position: { x: 0.5, y: 0.5 } },
          ],
        }),
      };

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(contentWithProducts),
      });

      const productIds = [
        product3Id.toString(),
        product1Id.toString(),
        product2Id.toString(),
      ];

      const result = await service.reorderProducts(contentId, userId, productIds);

      expect(result).toBeDefined();
      expect(contentWithProducts.save).toHaveBeenCalled();
      expect(result.products[0].productId.toString()).toBe(product3Id.toString());
      expect(result.products[1].productId.toString()).toBe(product1Id.toString());
      expect(result.products[2].productId.toString()).toBe(product2Id.toString());
    });

    it('should preserve timestamp and position when reordering', async () => {
      const userId = mockContent.userId.toString();
      const contentId = mockContent._id.toString();
      const product1Id = new Types.ObjectId();
      const product2Id = new Types.ObjectId();

      const contentWithProducts = {
        ...mockContent,
        userId: mockContent.userId,
        products: [
          { productId: product1Id, timestamp: 10 },
          { productId: product2Id, position: { x: 0.5, y: 0.5 } },
        ],
        save: jest.fn().mockImplementation(function() {
          return Promise.resolve(this);
        }),
      };

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(contentWithProducts),
      });

      const productIds = [product2Id.toString(), product1Id.toString()];

      const result = await service.reorderProducts(contentId, userId, productIds);

      expect(result.products[0].timestamp).toBeUndefined();
      expect(result.products[0].position).toEqual({ x: 0.5, y: 0.5 });
      expect(result.products[1].timestamp).toBe(10);
      expect(result.products[1].position).toBeUndefined();
    });

    it('should throw NotFoundException if content not found', async () => {
      const userId = new Types.ObjectId().toString();
      const contentId = new Types.ObjectId().toString();
      const productIds = [new Types.ObjectId().toString()];

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.reorderProducts(contentId, userId, productIds),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if content belongs to different user', async () => {
      const userId = new Types.ObjectId().toString();
      const contentId = mockContent._id.toString();
      const productIds = [new Types.ObjectId().toString()];

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: new Types.ObjectId(),
        }),
      });

      await expect(
        service.reorderProducts(contentId, userId, productIds),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for duplicate product IDs', async () => {
      const userId = mockContent.userId.toString();
      const contentId = mockContent._id.toString();
      const productId = new Types.ObjectId().toString();

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: mockContent.userId,
          products: [{ productId: new Types.ObjectId(productId) }],
        }),
      });

      const productIds = [productId, productId]; // Duplicate

      await expect(
        service.reorderProducts(contentId, userId, productIds),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if product ID not in content', async () => {
      const userId = mockContent.userId.toString();
      const contentId = mockContent._id.toString();
      const product1Id = new Types.ObjectId();
      const product2Id = new Types.ObjectId();

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: mockContent.userId,
          products: [{ productId: product1Id }],
        }),
      });

      const productIds = [product1Id.toString(), product2Id.toString()]; // product2Id not in content

      await expect(
        service.reorderProducts(contentId, userId, productIds),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if not all products are included', async () => {
      const userId = mockContent.userId.toString();
      const contentId = mockContent._id.toString();
      const product1Id = new Types.ObjectId();
      const product2Id = new Types.ObjectId();

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: mockContent.userId,
          products: [
            { productId: product1Id },
            { productId: product2Id },
          ],
        }),
      });

      const productIds = [product1Id.toString()]; // Missing product2Id

      await expect(
        service.reorderProducts(contentId, userId, productIds),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid contentId', async () => {
      const userId = new Types.ObjectId().toString();
      const productIds = [new Types.ObjectId().toString()];

      await expect(
        service.reorderProducts('invalid-id', userId, productIds),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid userId', async () => {
      const contentId = new Types.ObjectId().toString();
      const productIds = [new Types.ObjectId().toString()];

      await expect(
        service.reorderProducts(contentId, 'invalid-id', productIds),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid product ID in array', async () => {
      const userId = mockContent.userId.toString();
      const contentId = mockContent._id.toString();

      mockContentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockContent,
          userId: mockContent.userId,
        }),
      });

      const productIds = ['invalid-id'];

      await expect(
        service.reorderProducts(contentId, userId, productIds),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
