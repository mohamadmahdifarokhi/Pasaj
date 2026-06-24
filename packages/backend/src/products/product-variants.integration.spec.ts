import { Test, TestingModule } from '@nestjs/testing';
import { MongooseModule } from '@nestjs/mongoose';
import { Types, Connection } from 'mongoose';
import { ProductsService } from './products.service';
import { ProductIndexingService } from './product-indexing.service';
import { Product, ProductSchema, ProductDocument } from '../schemas/product.schema';
import { Content, ContentSchema } from '../schemas/content.schema';
import {
  connectTestDatabase,
  disconnectTestDatabase,
  cleanTestDatabase,
} from '../test-utils/test-database';

/**
 * Integration tests for Product Variants
 * Requirements: 5.1 (Product variants with options, pricing, and inventory)
 */
describe('ProductsService - Product Variants Integration', () => {
  let service: ProductsService;
  let moduleRef: TestingModule;
  let testConnection: Connection;

  const mockUserId = new Types.ObjectId();

  beforeAll(async () => {
    const { uri, connection } = await connectTestDatabase();
    testConnection = connection;

    moduleRef = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(uri),
        MongooseModule.forFeature([
          { name: Product.name, schema: ProductSchema },
          { name: Content.name, schema: ContentSchema },
        ]),
      ],
      providers: [
        ProductsService,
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

    service = moduleRef.get<ProductsService>(ProductsService);
  });

  afterEach(async () => {
    // Clean database after each test
    if (testConnection) {
      await cleanTestDatabase(testConnection);
    }
  });

  afterAll(async () => {
    await moduleRef.close();
    await disconnectTestDatabase();
  });

  describe('Variant Management', () => {
    it('should add a variant to a product', async () => {
      // Create a product
      const product = await service.create(mockUserId.toString(), {
        name: 'T-Shirt',
        description: 'Cotton T-Shirt',
        price: 50000,
        currency: 'IRR',
        category: 'Clothing',
      });

      // Add a variant
      const updatedProduct = await service.addVariant(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          name: 'Large Red',
          options: { size: 'L', color: 'Red' },
          price: 55000,
          sku: 'TSHIRT-L-RED',
          inventory: 10,
        },
      );

      expect(updatedProduct.variants).toHaveLength(1);
      expect(updatedProduct.variants[0].name).toBe('Large Red');
      expect(Object.fromEntries(updatedProduct.variants[0].options)).toEqual({
        size: 'L',
        color: 'Red',
      });
      expect(updatedProduct.variants[0].price).toBe(55000);
      expect(updatedProduct.variants[0].sku).toBe('TSHIRT-L-RED');
      expect(updatedProduct.variants[0].inventory).toBe(10);
      expect(updatedProduct.variants[0].id).toBeDefined();
    });

    it('should add multiple variants to a product', async () => {
      // Create a product
      const product = await service.create(mockUserId.toString(), {
        name: 'Shoes',
        description: 'Running Shoes',
        price: 200000,
        currency: 'IRR',
        category: 'Footwear',
      });

      // Add multiple variants
      await service.addVariant((product as any)._id.toString(), mockUserId.toString(), {
        name: 'Size 40 Black',
        options: { size: '40', color: 'Black' },
        inventory: 5,
      });

      await service.addVariant((product as any)._id.toString(), mockUserId.toString(), {
        name: 'Size 41 Black',
        options: { size: '41', color: 'Black' },
        inventory: 8,
      });

      const updatedProduct = await service.addVariant(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          name: 'Size 42 White',
          options: { size: '42', color: 'White' },
          price: 220000,
          inventory: 3,
        },
      );

      expect(updatedProduct.variants).toHaveLength(3);
      expect(updatedProduct.variants[0].name).toBe('Size 40 Black');
      expect(updatedProduct.variants[1].name).toBe('Size 41 Black');
      expect(updatedProduct.variants[2].name).toBe('Size 42 White');
      expect(updatedProduct.variants[2].price).toBe(220000);
    });

    it('should update a variant', async () => {
      // Create a product with a variant
      const product = await service.create(mockUserId.toString(), {
        name: 'Jacket',
        description: 'Winter Jacket',
        price: 500000,
        currency: 'IRR',
        category: 'Clothing',
      });

      const productWithVariant = await service.addVariant(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          name: 'Medium Blue',
          options: { size: 'M', color: 'Blue' },
          inventory: 15,
        },
      );

      const variantId = productWithVariant.variants[0].id;

      // Update the variant
      const updatedProduct = await service.updateVariant(
        (product as any)._id.toString(),
        mockUserId.toString(),
        variantId,
        {
          name: 'Medium Navy Blue',
          price: 550000,
          inventory: 12,
        },
      );

      expect(updatedProduct.variants).toHaveLength(1);
      expect(updatedProduct.variants[0].name).toBe('Medium Navy Blue');
      expect(updatedProduct.variants[0].price).toBe(550000);
      expect(updatedProduct.variants[0].inventory).toBe(12);
      // Options should remain unchanged
      expect(Object.fromEntries(updatedProduct.variants[0].options)).toEqual({
        size: 'M',
        color: 'Blue',
      });
    });

    it('should remove a variant from a product', async () => {
      // Create a product with variants
      const product = await service.create(mockUserId.toString(), {
        name: 'Pants',
        description: 'Jeans',
        price: 150000,
        currency: 'IRR',
        category: 'Clothing',
      });

      await service.addVariant((product as any)._id.toString(), mockUserId.toString(), {
        name: 'Size 30',
        options: { size: '30' },
        inventory: 10,
      });

      const productWith2Variants = await service.addVariant(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          name: 'Size 32',
          options: { size: '32' },
          inventory: 15,
        },
      );

      expect(productWith2Variants.variants).toHaveLength(2);

      const variantIdToRemove = productWith2Variants.variants[0].id;

      // Remove the first variant
      const updatedProduct = await service.removeVariant(
        (product as any)._id.toString(),
        mockUserId.toString(),
        variantIdToRemove,
      );

      expect(updatedProduct.variants).toHaveLength(1);
      expect(updatedProduct.variants[0].name).toBe('Size 32');
    });

    it('should get a specific variant', async () => {
      // Create a product with a variant
      const product = await service.create(mockUserId.toString(), {
        name: 'Hat',
        description: 'Baseball Cap',
        price: 80000,
        currency: 'IRR',
        category: 'Accessories',
      });

      const productWithVariant = await service.addVariant(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          name: 'One Size Red',
          options: { size: 'One Size', color: 'Red' },
          sku: 'HAT-RED',
          inventory: 20,
        },
      );

      const variantId = productWithVariant.variants[0].id;

      // Get the variant
      const variant = await service.getVariant(
        (product as any)._id.toString(),
        mockUserId.toString(),
        variantId,
      );

      expect(variant.id).toBe(variantId);
      expect(variant.name).toBe('One Size Red');
      expect(Object.fromEntries(variant.options)).toEqual({
        size: 'One Size',
        color: 'Red',
      });
      expect(variant.sku).toBe('HAT-RED');
      expect(variant.inventory).toBe(20);
    });

    it('should throw error when variant not found', async () => {
      // Create a product
      const product = await service.create(mockUserId.toString(), {
        name: 'Scarf',
        description: 'Wool Scarf',
        price: 120000,
        currency: 'IRR',
        category: 'Accessories',
      });

      const nonExistentVariantId = new Types.ObjectId().toString();

      // Try to get non-existent variant
      await expect(
        service.getVariant(
          (product as any)._id.toString(),
          mockUserId.toString(),
          nonExistentVariantId,
        ),
      ).rejects.toThrow('نوع محصول یافت نشد');
    });

    it('should support variant-specific pricing', async () => {
      // Create a product with base price
      const product = await service.create(mockUserId.toString(), {
        name: 'Laptop',
        description: 'Gaming Laptop',
        price: 20000000, // Base price
        currency: 'IRR',
        category: 'Electronics',
      });

      // Add variants with different prices
      await service.addVariant((product as any)._id.toString(), mockUserId.toString(), {
        name: '8GB RAM',
        options: { ram: '8GB', storage: '256GB' },
        // No price override - uses base price
        inventory: 5,
      });

      const productWithVariants = await service.addVariant(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          name: '16GB RAM',
          options: { ram: '16GB', storage: '512GB' },
          price: 25000000, // Override price
          inventory: 3,
        },
      );

      expect(productWithVariants.variants).toHaveLength(2);
      expect(productWithVariants.variants[0].price).toBeUndefined(); // Uses base price
      expect(productWithVariants.variants[1].price).toBe(25000000); // Override price
    });

    it('should support variant-specific inventory', async () => {
      // Create a product
      const product = await service.create(mockUserId.toString(), {
        name: 'Phone Case',
        description: 'Protective Case',
        price: 50000,
        currency: 'IRR',
        category: 'Accessories',
      });

      // Add variants with different inventory levels
      await service.addVariant((product as any)._id.toString(), mockUserId.toString(), {
        name: 'iPhone 13 Clear',
        options: { model: 'iPhone 13', color: 'Clear' },
        inventory: 50,
      });

      await service.addVariant((product as any)._id.toString(), mockUserId.toString(), {
        name: 'iPhone 13 Black',
        options: { model: 'iPhone 13', color: 'Black' },
        inventory: 30,
      });

      const productWithVariants = await service.addVariant(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          name: 'iPhone 14 Clear',
          options: { model: 'iPhone 14', color: 'Clear' },
          inventory: 5, // Low stock
        },
      );

      expect(productWithVariants.variants).toHaveLength(3);
      expect(productWithVariants.variants[0].inventory).toBe(50);
      expect(productWithVariants.variants[1].inventory).toBe(30);
      expect(productWithVariants.variants[2].inventory).toBe(5);
    });

    it('should link variants to parent product', async () => {
      // Create a product
      const product = await service.create(mockUserId.toString(), {
        name: 'Backpack',
        description: 'Travel Backpack',
        price: 300000,
        currency: 'IRR',
        category: 'Bags',
      });

      // Add a variant
      const productWithVariant = await service.addVariant(
        (product as any)._id.toString(),
        mockUserId.toString(),
        {
          name: '30L Black',
          options: { capacity: '30L', color: 'Black' },
          inventory: 10,
        },
      );

      // Verify the variant is linked to the parent product
      const fetchedProduct = await service.findOne(
        (product as any)._id.toString(),
        mockUserId.toString(),
      );

      expect(fetchedProduct.variants).toHaveLength(1);
      expect(fetchedProduct.variants[0].name).toBe('30L Black');
      expect((fetchedProduct as any)._id.toString()).toBe((product as any)._id.toString());
    });
  });
});
