import { Connection, Model } from 'mongoose';
import { Product, ProductSchema, ProductDocument } from './product.schema';
import { User, UserSchema } from './user.schema';
import { connectTestDatabase, disconnectTestDatabase } from '../test-utils/test-database';

describe('Product Schema', () => {
  let mongoConnection: Connection;
  let productModel: Model<ProductDocument>;
  let userModel: Model<any>;
  let testUserId: any;

  beforeAll(async () => {
    const { connection } = await connectTestDatabase();
    mongoConnection = connection;

    productModel = mongoConnection.model(Product.name, ProductSchema);
    userModel = mongoConnection.model(User.name, UserSchema);

    // Create a test user
    const testUser = new userModel({
      email: 'test@example.com',
      username: 'testuser',
      phone: '09123456789',
      passwordHash: 'hashedpassword',
      profile: { displayName: 'Test User' },
      subscription: { plan: 'free', status: 'active' },
      settings: {
        language: 'fa',
        timezone: 'Asia/Tehran',
        notifications: { email: true, push: true, sms: false },
      },
    });
    const savedUser = await testUser.save();
    testUserId = savedUser._id;
  }, 180000); // 3 minute timeout for MongoDB setup

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  afterEach(async () => {
    await productModel.deleteMany({});
  });

  describe('Product Creation', () => {
    it('should create a product with valid data', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'A test product description',
        price: 100000,
        currency: 'IRR',
        images: ['https://example.com/image1.jpg'],
        category: 'Electronics',
        tags: ['test', 'product'],
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct._id).toBeDefined();
      expect(savedProduct.name).toBe('Test Product');
      expect(savedProduct.description).toBe('A test product description');
      expect(savedProduct.price).toBe(100000);
      expect(savedProduct.currency).toBe('IRR');
      expect(savedProduct.category).toBe('Electronics');
      expect(savedProduct.status).toBe('active');
      expect(savedProduct.createdAt).toBeDefined();
      expect(savedProduct.updatedAt).toBeDefined();
    });

    it('should create a product with Persian text', async () => {
      const productData = {
        userId: testUserId,
        name: 'محصول تست',
        description: 'این یک توضیحات تستی است',
        price: 250000,
        currency: 'IRR',
        category: 'لوازم الکترونیکی',
        tags: ['تست', 'محصول'],
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.name).toBe('محصول تست');
      expect(savedProduct.description).toBe('این یک توضیحات تستی است');
      expect(savedProduct.category).toBe('لوازم الکترونیکی');
      expect(savedProduct.tags).toEqual(['تست', 'محصول']);
    });

    it('should create a product with inventory tracking', async () => {
      const productData = {
        userId: testUserId,
        name: 'Product with Inventory',
        description: 'Test product',
        price: 50000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
        inventory: {
          tracked: true,
          quantity: 100,
          lowStockThreshold: 10,
          allowBackorder: false,
        },
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.inventory.tracked).toBe(true);
      expect(savedProduct.inventory.quantity).toBe(100);
      expect(savedProduct.inventory.lowStockThreshold).toBe(10);
      expect(savedProduct.inventory.allowBackorder).toBe(false);
    });

    it('should create a product with multiple images', async () => {
      const productData = {
        userId: testUserId,
        name: 'Product with Images',
        description: 'Test product',
        price: 75000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
        images: [
          'https://example.com/image1.jpg',
          'https://example.com/image2.jpg',
          'https://example.com/image3.jpg',
        ],
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.images).toHaveLength(3);
      expect(savedProduct.images).toEqual([
        'https://example.com/image1.jpg',
        'https://example.com/image2.jpg',
        'https://example.com/image3.jpg',
      ]);
    });
  });

  describe('Validation Rules', () => {
    it('should require userId', async () => {
      const productData = {
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);

      await expect(product.save()).rejects.toThrow();
    });

    it('should require name', async () => {
      const productData = {
        userId: testUserId,
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);

      await expect(product.save()).rejects.toThrow();
    });

    it('should require description', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);

      await expect(product.save()).rejects.toThrow();
    });

    it('should require price', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);

      await expect(product.save()).rejects.toThrow();
    });

    it('should require category', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        status: 'active',
      };

      const product = new productModel(productData);

      await expect(product.save()).rejects.toThrow();
    });

    it('should enforce price >= 0', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: -100,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);

      await expect(product.save()).rejects.toThrow();
    });

    it('should allow price = 0', async () => {
      const productData = {
        userId: testUserId,
        name: 'Free Product',
        description: 'Test description',
        price: 0,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.price).toBe(0);
    });

    it('should enforce name length minimum 1 character', async () => {
      const productData = {
        userId: testUserId,
        name: '',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);

      await expect(product.save()).rejects.toThrow();
    });

    it('should enforce name length maximum 200 characters', async () => {
      const longName = 'a'.repeat(201);
      const productData = {
        userId: testUserId,
        name: longName,
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);

      await expect(product.save()).rejects.toThrow();
    });

    it('should allow name with exactly 200 characters', async () => {
      const maxLengthName = 'a'.repeat(200);
      const productData = {
        userId: testUserId,
        name: maxLengthName,
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.name).toBe(maxLengthName);
      expect(savedProduct.name.length).toBe(200);
    });

    it('should allow name with exactly 1 character', async () => {
      const productData = {
        userId: testUserId,
        name: 'A',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.name).toBe('A');
      expect(savedProduct.name.length).toBe(1);
    });

    it('should enforce currency enum values', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'EUR', // Invalid currency
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);

      await expect(product.save()).rejects.toThrow();
    });

    it('should enforce status enum values', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'invalid', // Invalid status
      };

      const product = new productModel(productData);

      await expect(product.save()).rejects.toThrow();
    });
  });

  describe('Default Values', () => {
    it('should set default currency to IRR', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.currency).toBe('IRR');
    });

    it('should set default status to draft', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.status).toBe('draft');
    });

    it('should set default empty arrays for images, tags, variants, linkedContent, externalLinks', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.images).toEqual([]);
      expect(savedProduct.tags).toEqual([]);
      expect(savedProduct.variants).toEqual([]);
      expect(savedProduct.linkedContent).toEqual([]);
      expect(savedProduct.externalLinks).toEqual([]);
    });

    it('should set default inventory values', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.inventory.tracked).toBe(false);
      expect(savedProduct.inventory.allowBackorder).toBe(false);
    });

    it('should set default analytics values', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.analytics.views).toBe(0);
      expect(savedProduct.analytics.clicks).toBe(0);
      expect(savedProduct.analytics.conversionRate).toBe(0);
    });
  });

  describe('Optional Fields', () => {
    it('should allow optional compareAtPrice', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 80000,
        compareAtPrice: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.compareAtPrice).toBe(100000);
    });

    it('should allow optional sku', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
        sku: 'TEST-SKU-001',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.sku).toBe('TEST-SKU-001');
    });

    it('should allow optional barcode', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
        barcode: '1234567890123',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.barcode).toBe('1234567890123');
    });

    it('should allow optional weight', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
        weight: 500,
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.weight).toBe(500);
    });

    it('should allow optional dimensions', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
        dimensions: {
          length: 10,
          width: 5,
          height: 3,
          unit: 'cm',
        },
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.dimensions).toBeDefined();
      expect(savedProduct.dimensions?.length).toBe(10);
      expect(savedProduct.dimensions?.width).toBe(5);
      expect(savedProduct.dimensions?.height).toBe(3);
      expect(savedProduct.dimensions?.unit).toBe('cm');
    });

    it('should allow optional seo fields', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
        seo: {
          title: 'SEO Title',
          description: 'SEO Description',
          keywords: ['keyword1', 'keyword2'],
        },
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.seo).toBeDefined();
      expect(savedProduct.seo?.title).toBe('SEO Title');
      expect(savedProduct.seo?.description).toBe('SEO Description');
      expect(savedProduct.seo?.keywords).toEqual(['keyword1', 'keyword2']);
    });
  });

  describe('Timestamps', () => {
    it('should automatically set createdAt and updatedAt', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      expect(savedProduct.createdAt).toBeDefined();
      expect(savedProduct.updatedAt).toBeDefined();
      expect(savedProduct.createdAt).toBeInstanceOf(Date);
      expect(savedProduct.updatedAt).toBeInstanceOf(Date);
    });

    it('should update updatedAt on modification', async () => {
      const productData = {
        userId: testUserId,
        name: 'Test Product',
        description: 'Test description',
        price: 100000,
        currency: 'IRR',
        category: 'Test',
        status: 'active',
      };

      const product = new productModel(productData);
      const savedProduct = await product.save();

      const originalUpdatedAt = savedProduct.updatedAt;

      // Wait a bit to ensure timestamp difference
      await new Promise((resolve) => setTimeout(resolve, 10));

      savedProduct.price = 150000;
      await savedProduct.save();

      expect(savedProduct.updatedAt.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
    });
  });
});
