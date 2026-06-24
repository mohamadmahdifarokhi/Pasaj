import { Connection, Model } from 'mongoose';
import * as fc from 'fast-check';
import { Product, ProductSchema, ProductDocument } from './product.schema';
import { User, UserSchema } from './user.schema';
import { connectTestDatabase, disconnectTestDatabase } from '../test-utils/test-database';

/**
 * Property-Based Tests for Product Model
 *
 * **Validates: Requirements 5.1, 5.8**
 *
 * These tests verify that the Product model correctly handles:
 * - Product creation with name, description, price, images
 * - Inventory tracking fields
 * - Validation rules (price >= 0, name length 1-200)
 * - Persian text support in all fields
 */
describe('Product Schema - Property-Based Tests', () => {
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

  /**
   * Custom arbitraries for generating valid product data
   */
  const productNameArbitrary = fc.string({ minLength: 1, maxLength: 200 });

  const persianProductNameArbitrary = fc.oneof(
    fc.constant('محصول تست'),
    fc.constant('کالای دیجیتال'),
    fc.constant('لوازم خانگی'),
    fc.constant('پوشاک'),
    fc.constant('کتاب و مجله'),
    fc.constant('لوازم الکترونیکی'),
    fc.constant('مواد غذایی'),
    fc.constant('آرایشی و بهداشتی'),
  );

  const productDescriptionArbitrary = fc.string({ minLength: 1, maxLength: 1000 });

  const persianDescriptionArbitrary = fc.oneof(
    fc.constant('این یک توضیحات تستی است'),
    fc.constant('محصول با کیفیت بالا'),
    fc.constant('مناسب برای استفاده روزمره'),
    fc.constant('دارای گارانتی معتبر'),
  );

  const priceArbitrary = fc.integer({ min: 0, max: 100000000 });

  const currencyArbitrary = fc.constantFrom('IRR', 'USD');

  const categoryArbitrary = fc.oneof(
    fc.constant('Electronics'),
    fc.constant('Clothing'),
    fc.constant('Food'),
    fc.constant('Books'),
    fc.constant('Home'),
  );

  const persianCategoryArbitrary = fc.oneof(
    fc.constant('لوازم الکترونیکی'),
    fc.constant('پوشاک'),
    fc.constant('مواد غذایی'),
    fc.constant('کتاب'),
    fc.constant('لوازم خانگی'),
  );

  const tagsArbitrary = fc.array(fc.string({ minLength: 1, maxLength: 50 }), {
    minLength: 0,
    maxLength: 10,
  });

  const persianTagsArbitrary = fc.array(
    fc.oneof(
      fc.constant('تست'),
      fc.constant('محصول'),
      fc.constant('جدید'),
      fc.constant('تخفیف'),
      fc.constant('ویژه'),
    ),
    { minLength: 0, maxLength: 5 },
  );

  const imagesArbitrary = fc.array(fc.webUrl(), { minLength: 0, maxLength: 10 });

  const statusArbitrary = fc.constantFrom('active', 'draft', 'archived');

  const inventoryArbitrary = fc.record({
    tracked: fc.boolean(),
    quantity: fc.option(fc.integer({ min: 0, max: 10000 }), { nil: undefined }),
    lowStockThreshold: fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
    allowBackorder: fc.boolean(),
  });

  const productArbitrary = fc.record({
    name: productNameArbitrary,
    description: productDescriptionArbitrary,
    price: priceArbitrary,
    currency: currencyArbitrary,
    category: categoryArbitrary,
    tags: tagsArbitrary,
    images: imagesArbitrary,
    status: statusArbitrary,
    inventory: inventoryArbitrary,
  });

  const persianProductArbitrary = fc.record({
    name: persianProductNameArbitrary,
    description: persianDescriptionArbitrary,
    price: priceArbitrary,
    currency: currencyArbitrary,
    category: persianCategoryArbitrary,
    tags: persianTagsArbitrary,
    images: imagesArbitrary,
    status: statusArbitrary,
    inventory: inventoryArbitrary,
  });

  describe('Property: Product CRUD Round-Trip', () => {
    /**
     * **Validates: Requirements 5.1**
     *
     * This test verifies that creating a product and retrieving it returns equivalent data.
     * The round-trip property ensures data persistence integrity.
     */
    it(
      'should preserve all product data through create-retrieve round-trip',
      async () => {
        await fc.assert(
          fc.asyncProperty(productArbitrary, async (productData) => {
            // Create product
            const product = new productModel({
              userId: testUserId,
              ...productData,
            });
            const savedProduct = await product.save();

            // Retrieve product
            const retrievedProduct = await productModel.findById(savedProduct._id).exec();

            // Assertions: Verify data equivalence
            expect(retrievedProduct).toBeDefined();
            expect(retrievedProduct!.name).toBe(productData.name);
            expect(retrievedProduct!.description).toBe(productData.description);
            expect(retrievedProduct!.price).toBe(productData.price);
            expect(retrievedProduct!.currency).toBe(productData.currency);
            expect(retrievedProduct!.category).toBe(productData.category);
            expect(retrievedProduct!.status).toBe(productData.status);

            // Verify arrays
            expect(retrievedProduct!.tags).toEqual(productData.tags);
            expect(retrievedProduct!.images).toEqual(productData.images);

            // Verify inventory
            expect(retrievedProduct!.inventory.tracked).toBe(productData.inventory.tracked);
            expect(retrievedProduct!.inventory.allowBackorder).toBe(
              productData.inventory.allowBackorder,
            );

            // Verify timestamps
            expect(retrievedProduct!.createdAt).toBeDefined();
            expect(retrievedProduct!.updatedAt).toBeDefined();
          }),
          { numRuns: 20 },
        );
      },
      30000,
    );
  });

  describe('Property: Price Validation', () => {
    /**
     * **Validates: Requirements 5.1**
     *
     * This test verifies that price validation correctly enforces price >= 0.
     */
    it(
      'should accept all non-negative prices',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.integer({ min: 0, max: 1000000000 }),
            async (price) => {
              const product = new productModel({
                userId: testUserId,
                name: 'Test Product',
                description: 'Test description',
                price: price,
                currency: 'IRR',
                category: 'Test',
                status: 'active',
              });

              const savedProduct = await product.save();
              expect(savedProduct.price).toBe(price);
              expect(savedProduct.price).toBeGreaterThanOrEqual(0);
            },
          ),
          { numRuns: 50 },
        );
      },
      30000,
    );

    it(
      'should reject negative prices',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.integer({ min: -1000000, max: -1 }),
            async (negativePrice) => {
              const product = new productModel({
                userId: testUserId,
                name: 'Test Product',
                description: 'Test description',
                price: negativePrice,
                currency: 'IRR',
                category: 'Test',
                status: 'active',
              });

              await expect(product.save()).rejects.toThrow();
            },
          ),
          { numRuns: 20 },
        );
      },
      30000,
    );
  });

  describe('Property: Name Length Validation', () => {
    /**
     * **Validates: Requirements 5.1**
     *
     * This test verifies that name length validation correctly enforces 1-200 characters.
     */
    it(
      'should accept names with length between 1 and 200 characters',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.string({ minLength: 1, maxLength: 200 }),
            async (name) => {
              const product = new productModel({
                userId: testUserId,
                name: name,
                description: 'Test description',
                price: 100000,
                currency: 'IRR',
                category: 'Test',
                status: 'active',
              });

              const savedProduct = await product.save();
              expect(savedProduct.name).toBe(name);
              expect(savedProduct.name.length).toBeGreaterThanOrEqual(1);
              expect(savedProduct.name.length).toBeLessThanOrEqual(200);
            },
          ),
          { numRuns: 50 },
        );
      },
      30000,
    );

    it(
      'should reject names longer than 200 characters',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.string({ minLength: 201, maxLength: 500 }),
            async (longName) => {
              const product = new productModel({
                userId: testUserId,
                name: longName,
                description: 'Test description',
                price: 100000,
                currency: 'IRR',
                category: 'Test',
                status: 'active',
              });

              await expect(product.save()).rejects.toThrow();
            },
          ),
          { numRuns: 20 },
        );
      },
      30000,
    );
  });

  describe('Property: Persian Text Support', () => {
    /**
     * **Validates: Requirements 5.8**
     *
     * This test verifies that Persian text is correctly stored and retrieved
     * in all product fields without corruption.
     */
    it(
      'should preserve Persian text in all fields',
      async () => {
        await fc.assert(
          fc.asyncProperty(persianProductArbitrary, async (productData) => {
            const product = new productModel({
              userId: testUserId,
              ...productData,
            });
            const savedProduct = await product.save();

            // Retrieve product
            const retrievedProduct = await productModel.findById(savedProduct._id).exec();

            // Verify Persian text is preserved
            expect(retrievedProduct!.name).toBe(productData.name);
            expect(retrievedProduct!.description).toBe(productData.description);
            expect(retrievedProduct!.category).toBe(productData.category);
            expect(retrievedProduct!.tags).toEqual(productData.tags);

            // Verify no encoding corruption
            expect(retrievedProduct!.name).toMatch(/[\u0600-\u06FF]/); // Persian Unicode range
          }),
          { numRuns: 20 },
        );
      },
      30000,
    );

    it(
      'should handle mixed Persian and English text',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.tuple(persianProductNameArbitrary, fc.string({ minLength: 1, maxLength: 50 })),
            async ([persianName, englishSuffix]) => {
              const mixedName = `${persianName} ${englishSuffix}`;

              // Ensure mixed name doesn't exceed 200 characters
              if (mixedName.length > 200) {
                return; // Skip this test case
              }

              const product = new productModel({
                userId: testUserId,
                name: mixedName,
                description: 'Test description',
                price: 100000,
                currency: 'IRR',
                category: 'Test',
                status: 'active',
              });

              const savedProduct = await product.save();
              const retrievedProduct = await productModel.findById(savedProduct._id).exec();

              expect(retrievedProduct!.name).toBe(mixedName);
            },
          ),
          { numRuns: 20 },
        );
      },
      30000,
    );
  });

  describe('Property: Inventory Tracking', () => {
    /**
     * **Validates: Requirements 5.1**
     *
     * This test verifies that inventory tracking fields are correctly stored and retrieved.
     */
    it(
      'should preserve inventory tracking data',
      async () => {
        await fc.assert(
          fc.asyncProperty(inventoryArbitrary, async (inventory) => {
            const product = new productModel({
              userId: testUserId,
              name: 'Test Product',
              description: 'Test description',
              price: 100000,
              currency: 'IRR',
              category: 'Test',
              status: 'active',
              inventory: inventory,
            });

            const savedProduct = await product.save();
            const retrievedProduct = await productModel.findById(savedProduct._id).exec();

            expect(retrievedProduct!.inventory.tracked).toBe(inventory.tracked);
            expect(retrievedProduct!.inventory.allowBackorder).toBe(inventory.allowBackorder);

            if (inventory.quantity !== undefined) {
              expect(retrievedProduct!.inventory.quantity).toBe(inventory.quantity);
            }

            if (inventory.lowStockThreshold !== undefined) {
              expect(retrievedProduct!.inventory.lowStockThreshold).toBe(
                inventory.lowStockThreshold,
              );
            }
          }),
          { numRuns: 30 },
        );
      },
      30000,
    );
  });

  describe('Property: Multiple Products Integrity', () => {
    /**
     * **Validates: Requirements 5.1**
     *
     * This test verifies that multiple products can be created and retrieved
     * without data corruption or interference.
     */
    it(
      'should maintain data integrity for multiple products',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.array(productArbitrary, { minLength: 2, maxLength: 10 }),
            async (productsData) => {
              // Clean up before this test iteration
              await productModel.deleteMany({ userId: testUserId });

              const createdProducts: any[] = [];

              // Create all products
              for (const productData of productsData) {
                const product = new productModel({
                  userId: testUserId,
                  ...productData,
                });
                const savedProduct = await product.save();
                createdProducts.push({ data: productData, saved: savedProduct });
              }

              // Verify each product can be retrieved with correct data
              for (const { data, saved } of createdProducts) {
                const retrieved = await productModel.findById(saved._id).exec();

                expect(retrieved).toBeDefined();
                expect(retrieved!.name).toBe(data.name);
                expect(retrieved!.description).toBe(data.description);
                expect(retrieved!.price).toBe(data.price);
                expect(retrieved!.category).toBe(data.category);
              }

              // Verify all products exist
              const allProducts = await productModel.find({ userId: testUserId }).exec();
              expect(allProducts.length).toBe(productsData.length);
            },
          ),
          { numRuns: 10 },
        );
      },
      30000,
    );
  });

  describe('Property: Update Operations', () => {
    /**
     * **Validates: Requirements 5.1**
     *
     * This test verifies that product updates correctly modify data
     * while preserving other fields.
     */
    it(
      'should correctly update product fields',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.tuple(productArbitrary, fc.integer({ min: 0, max: 1000000 })),
            async ([initialData, newPrice]) => {
              // Create product
              const product = new productModel({
                userId: testUserId,
                ...initialData,
              });
              const savedProduct = await product.save();

              // Update price
              savedProduct.price = newPrice;
              await savedProduct.save();

              // Retrieve and verify
              const retrievedProduct = await productModel.findById(savedProduct._id).exec();

              expect(retrievedProduct!.price).toBe(newPrice);
              // Verify other fields unchanged
              expect(retrievedProduct!.name).toBe(initialData.name);
              expect(retrievedProduct!.description).toBe(initialData.description);
              expect(retrievedProduct!.category).toBe(initialData.category);
            },
          ),
          { numRuns: 20 },
        );
      },
      30000,
    );
  });

  describe('Property: Images Array', () => {
    /**
     * **Validates: Requirements 5.1**
     *
     * This test verifies that product images array is correctly stored and retrieved.
     */
    it(
      'should preserve images array',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.array(fc.webUrl(), { minLength: 0, maxLength: 20 }),
            async (images) => {
              const product = new productModel({
                userId: testUserId,
                name: 'Test Product',
                description: 'Test description',
                price: 100000,
                currency: 'IRR',
                category: 'Test',
                status: 'active',
                images: images,
              });

              const savedProduct = await product.save();
              const retrievedProduct = await productModel.findById(savedProduct._id).exec();

              expect(retrievedProduct!.images).toEqual(images);
              expect(retrievedProduct!.images.length).toBe(images.length);
            },
          ),
          { numRuns: 30 },
        );
      },
      30000,
    );
  });
});
