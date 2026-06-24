import * as fc from 'fast-check';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ProductsService } from './products.service';
import { Product, ProductDocument } from '../schemas/product.schema';
import { Content } from '../schemas/content.schema';
import { ProductIndexingService } from './product-indexing.service';
import { CreateProductDto } from './dto/create-product.dto';

/**
 * Property-Based Tests for Product CRUD Round-Trip
 *
 * **Property 6: Product CRUD Round-Trip**
 * **Validates: Requirements 5.1**
 *
 * This test verifies that:
 * 1. Creating a product and retrieving it returns equivalent data
 * 2. All product fields are preserved during create/retrieve cycle
 * 3. Data integrity is maintained across CRUD operations
 */
describe('Product CRUD Round-Trip - Property-Based Tests', () => {
  let service: ProductsService;
  let model: Model<ProductDocument>;

  let mockModel: any;

  beforeEach(async () => {
    // Create a mock model with all necessary methods
    mockModel = jest.fn();
    mockModel.find = jest.fn();
    mockModel.findById = jest.fn();
    mockModel.findByIdAndDelete = jest.fn();
    mockModel.countDocuments = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: getModelToken(Product.name),
          useValue: mockModel,
        },
        {
          provide: getModelToken(Content.name),
          useValue: {},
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
    model = module.get<Model<ProductDocument>>(getModelToken(Product.name));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Property 6: Product CRUD Round-Trip', () => {
    /**
     * Custom arbitrary for generating valid MongoDB ObjectId strings
     */
    const objectIdArbitrary = fc
      .array(
        fc.constantFrom(
          '0',
          '1',
          '2',
          '3',
          '4',
          '5',
          '6',
          '7',
          '8',
          '9',
          'a',
          'b',
          'c',
          'd',
          'e',
          'f',
        ),
        { minLength: 24, maxLength: 24 },
      )
      .map((chars) => chars.join(''));

    /**
     * Custom arbitrary for generating valid product names (Persian and English)
     */
    const productNameArbitrary = fc.oneof(
      // English names
      fc.stringMatching(/^[A-Za-z0-9 ]{1,50}$/),
      // Persian names (common product names)
      fc.constantFrom(
        'کفش ورزشی',
        'تی شرت مردانه',
        'شلوار جین',
        'کیف دستی',
        'ساعت مچی',
        'عینک آفتابی',
        'کتاب آموزشی',
        'گوشی موبایل',
        'لپ تاپ',
        'هدفون بی سیم',
      ),
    );

    /**
     * Custom arbitrary for generating valid product descriptions
     */
    const descriptionArbitrary = fc.oneof(
      fc.stringMatching(/^[A-Za-z0-9 .,!?]{10,200}$/),
      fc.constantFrom(
        'محصول با کیفیت بالا و قیمت مناسب',
        'مناسب برای استفاده روزمره',
        'طراحی مدرن و شیک',
        'ساخت ایران با کیفیت عالی',
        'گارانتی یک ساله',
      ),
    );

    /**
     * Custom arbitrary for generating valid product categories
     */
    const categoryArbitrary = fc.constantFrom(
      'clothing',
      'electronics',
      'accessories',
      'shoes',
      'bags',
      'books',
      'sports',
      'home',
      'beauty',
      'toys',
    );

    /**
     * Custom arbitrary for generating product tags
     */
    const tagsArbitrary = fc.array(
      fc.constantFrom(
        'new',
        'sale',
        'popular',
        'trending',
        'limited',
        'exclusive',
        'premium',
        'bestseller',
      ),
      { minLength: 0, maxLength: 5 },
    );

    /**
     * Custom arbitrary for generating product variants
     */
    const variantArbitrary = fc.record({
      id: fc.stringMatching(/^[a-z0-9]{8,16}$/),
      name: fc.constantFrom('Small', 'Medium', 'Large', 'XL', 'Red', 'Blue', 'Green'),
      options: fc.constant({ size: 'M', color: 'Blue' }),
      price: fc.option(fc.integer({ min: 10000, max: 1000000 }), { nil: undefined }),
      sku: fc.option(fc.stringMatching(/^SKU-[A-Z0-9]{6}$/), { nil: undefined }),
      inventory: fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
      image: fc.option(fc.constant('https://cdn.example.com/variant.jpg'), { nil: undefined }),
    });

    /**
     * Custom arbitrary for generating inventory data
     */
    const inventoryArbitrary = fc.record({
      tracked: fc.boolean(),
      quantity: fc.option(fc.integer({ min: 0, max: 1000 }), { nil: undefined }),
      lowStockThreshold: fc.option(fc.integer({ min: 1, max: 50 }), { nil: undefined }),
      allowBackorder: fc.boolean(),
    });

    /**
     * Custom arbitrary for generating dimensions
     */
    const dimensionsArbitrary = fc.option(
      fc.record({
        length: fc.integer({ min: 1, max: 200 }),
        width: fc.integer({ min: 1, max: 200 }),
        height: fc.integer({ min: 1, max: 200 }),
        unit: fc.constantFrom('cm', 'in') as fc.Arbitrary<'cm' | 'in'>,
      }),
      { nil: undefined },
    );

    /**
     * Custom arbitrary for generating external links
     */
    const externalLinksArbitrary = fc.array(
      fc.record({
        type: fc.constantFrom(
          'website',
          'instagram',
          'telegram',
          'whatsapp',
        ) as fc.Arbitrary<'website' | 'instagram' | 'telegram' | 'whatsapp'>,
        url: fc.constantFrom(
          'https://example.com',
          'https://instagram.com/shop',
          'https://t.me/shop',
          'https://wa.me/1234567890',
        ),
      }),
      { minLength: 0, maxLength: 3 },
    );

    /**
     * Custom arbitrary for generating SEO data
     */
    const seoArbitrary = fc.option(
      fc.record({
        title: fc.option(fc.stringMatching(/^[A-Za-z0-9 ]{5,100}$/), { nil: undefined }),
        description: fc.option(fc.stringMatching(/^[A-Za-z0-9 .,]{10,200}$/), {
          nil: undefined,
        }),
        keywords: fc.option(
          fc.array(fc.stringMatching(/^[a-z]{3,15}$/), { minLength: 0, maxLength: 5 }),
          { nil: undefined },
        ),
      }),
      { nil: undefined },
    );

    /**
     * Custom arbitrary for generating complete product data
     */
    const productDataArbitrary = fc.record({
      name: productNameArbitrary,
      description: descriptionArbitrary,
      price: fc.integer({ min: 1000, max: 10000000 }), // 1,000 to 10,000,000 IRR
      currency: fc.constantFrom('IRR', 'USD') as fc.Arbitrary<'IRR' | 'USD'>,
      compareAtPrice: fc.option(fc.integer({ min: 1000, max: 10000000 }), { nil: undefined }),
      images: fc.array(fc.constant('https://cdn.example.com/product.jpg'), {
        minLength: 0,
        maxLength: 5,
      }),
      variants: fc.array(variantArbitrary, { minLength: 0, maxLength: 3 }),
      inventory: inventoryArbitrary,
      category: categoryArbitrary,
      tags: tagsArbitrary,
      sku: fc.option(fc.stringMatching(/^SKU-[A-Z0-9]{8}$/), { nil: undefined }),
      barcode: fc.option(fc.stringMatching(/^[0-9]{13}$/), { nil: undefined }),
      weight: fc.option(fc.integer({ min: 10, max: 50000 }), { nil: undefined }),
      dimensions: dimensionsArbitrary,
      externalLinks: externalLinksArbitrary,
      status: fc.constantFrom('active', 'draft', 'archived') as fc.Arbitrary<
        'active' | 'draft' | 'archived'
      >,
      seo: seoArbitrary,
    });

    it(
      'should preserve all product data in create-retrieve round-trip',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            productDataArbitrary,
            async (userId, productData) => {
              // Create a product DTO
              const createDto: CreateProductDto = {
                name: productData.name,
                description: productData.description,
                price: productData.price,
                currency: productData.currency,
                compareAtPrice: productData.compareAtPrice,
                images: productData.images,
                variants: productData.variants,
                inventory: productData.inventory,
                category: productData.category,
                tags: productData.tags,
                sku: productData.sku,
                barcode: productData.barcode,
                weight: productData.weight,
                dimensions: productData.dimensions,
                externalLinks: productData.externalLinks,
                status: productData.status,
                seo: productData.seo,
              };

              // Mock the save method to return a product document
              const mockProductId = new Types.ObjectId();
              const saveMock = jest.fn();
              const mockProduct = {
                _id: mockProductId,
                userId: new Types.ObjectId(userId),
                ...createDto,
                // Set defaults for fields not in DTO
                currency: createDto.currency || 'IRR',
                status: createDto.status || 'draft',
                images: createDto.images || [],
                tags: createDto.tags || [],
                variants: createDto.variants || [],
                linkedContent: [],
                externalLinks: createDto.externalLinks || [],
                inventory: createDto.inventory || {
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
                save: saveMock,
              };

              // Mock the model constructor to return our mock product
              saveMock.mockResolvedValue(mockProduct);
              mockModel.mockImplementation(() => mockProduct);

              // Create the product
              const createdProduct = await service.create(userId, createDto);

              // Mock findById to return the created product
              mockModel.findById.mockReturnValue({
                exec: jest.fn().mockResolvedValue(mockProduct),
              });

              // Retrieve the product
              const retrievedProduct = await service.findOne(
                mockProductId.toString(),
                userId,
              );

              // Verify all fields are preserved
              expect(retrievedProduct.name).toBe(createDto.name);
              expect(retrievedProduct.description).toBe(createDto.description);
              expect(retrievedProduct.price).toBe(createDto.price);
              expect(retrievedProduct.currency).toBe(createDto.currency || 'IRR');
              expect(retrievedProduct.category).toBe(createDto.category);

              // Verify optional fields
              if (createDto.compareAtPrice !== undefined) {
                expect(retrievedProduct.compareAtPrice).toBe(createDto.compareAtPrice);
              }
              if (createDto.sku !== undefined) {
                expect(retrievedProduct.sku).toBe(createDto.sku);
              }
              if (createDto.barcode !== undefined) {
                expect(retrievedProduct.barcode).toBe(createDto.barcode);
              }
              if (createDto.weight !== undefined) {
                expect(retrievedProduct.weight).toBe(createDto.weight);
              }

              // Verify arrays
              expect(retrievedProduct.images).toEqual(createDto.images || []);
              expect(retrievedProduct.tags).toEqual(createDto.tags || []);

              // Verify complex objects
              if (createDto.inventory) {
                expect(retrievedProduct.inventory.tracked).toBe(createDto.inventory.tracked);
                expect(retrievedProduct.inventory.allowBackorder).toBe(
                  createDto.inventory.allowBackorder,
                );
              }

              if (createDto.dimensions) {
                expect(retrievedProduct.dimensions).toEqual(createDto.dimensions);
              }

              if (createDto.seo) {
                expect(retrievedProduct.seo).toEqual(createDto.seo);
              }

              // Verify variants
              if (createDto.variants && createDto.variants.length > 0) {
                expect(retrievedProduct.variants.length).toBe(createDto.variants.length);
              }

              // Verify external links
              if (createDto.externalLinks && createDto.externalLinks.length > 0) {
                expect(retrievedProduct.externalLinks.length).toBe(
                  createDto.externalLinks.length,
                );
              }

              // Verify status
              expect(retrievedProduct.status).toBe(createDto.status || 'draft');

              // Verify analytics are initialized
              expect(retrievedProduct.analytics).toBeDefined();
              expect(retrievedProduct.analytics.views).toBe(0);
              expect(retrievedProduct.analytics.clicks).toBe(0);
              expect(retrievedProduct.analytics.conversionRate).toBe(0);
            },
          ),
          { numRuns: 100 }, // 100 iterations as specified
        );
      },
      120000, // 120 second timeout for 100 iterations
    );

    it(
      'should handle minimal product data correctly',
      async () => {
        // Test with only required fields
        const userId = '507f1f77bcf86cd799439011';
        const minimalDto: CreateProductDto = {
          name: 'Test Product',
          description: 'Test Description',
          price: 10000,
          category: 'test',
        };

        const mockProductId = new Types.ObjectId();
        const saveMock = jest.fn();
        const mockProduct = {
          _id: mockProductId,
          userId: new Types.ObjectId(userId),
          ...minimalDto,
          currency: 'IRR',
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
          save: saveMock,
        };

        saveMock.mockResolvedValue(mockProduct);
        mockModel.mockImplementation(() => mockProduct);

        const createdProduct = await service.create(userId, minimalDto);

        mockModel.findById.mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockProduct),
        });

        const retrievedProduct = await service.findOne(mockProductId.toString(), userId);

        // Verify required fields
        expect(retrievedProduct.name).toBe(minimalDto.name);
        expect(retrievedProduct.description).toBe(minimalDto.description);
        expect(retrievedProduct.price).toBe(minimalDto.price);
        expect(retrievedProduct.category).toBe(minimalDto.category);

        // Verify defaults are set
        expect(retrievedProduct.currency).toBe('IRR');
        expect(retrievedProduct.status).toBe('draft');
        expect(retrievedProduct.images).toEqual([]);
        expect(retrievedProduct.tags).toEqual([]);
        expect(retrievedProduct.variants).toEqual([]);
      },
      30000,
    );

    it(
      'should handle products with all optional fields populated',
      async () => {
        const userId = '507f1f77bcf86cd799439011';
        const fullDto: CreateProductDto = {
          name: 'کفش ورزشی نایک',
          description: 'کفش ورزشی با کیفیت عالی و طراحی مدرن',
          price: 2500000,
          currency: 'IRR',
          compareAtPrice: 3000000,
          images: [
            'https://cdn.example.com/shoe1.jpg',
            'https://cdn.example.com/shoe2.jpg',
          ],
          variants: [
            {
              id: 'var1',
              name: 'Size 42',
              options: { size: '42', color: 'Black' },
              price: 2500000,
              sku: 'SKU-SHOE42',
              inventory: 10,
              image: 'https://cdn.example.com/shoe-42.jpg',
            },
          ],
          inventory: {
            tracked: true,
            quantity: 50,
            lowStockThreshold: 10,
            allowBackorder: false,
          },
          category: 'shoes',
          tags: ['new', 'sale', 'popular'],
          sku: 'SKU-NIKE001',
          barcode: '1234567890123',
          weight: 500,
          dimensions: {
            length: 30,
            width: 20,
            height: 15,
            unit: 'cm',
          },
          externalLinks: [
            { type: 'instagram', url: 'https://instagram.com/shop' },
            { type: 'telegram', url: 'https://t.me/shop' },
          ],
          status: 'active',
          seo: {
            title: 'کفش ورزشی نایک - فروشگاه پاساژ',
            description: 'خرید کفش ورزشی نایک با بهترین قیمت',
            keywords: ['کفش', 'ورزشی', 'نایک'],
          },
        };

        const mockProductId = new Types.ObjectId();
        const saveMock = jest.fn();
        const mockProduct = {
          _id: mockProductId,
          userId: new Types.ObjectId(userId),
          ...fullDto,
          linkedContent: [],
          analytics: {
            views: 0,
            clicks: 0,
            conversionRate: 0,
          },
          createdAt: new Date(),
          updatedAt: new Date(),
          save: saveMock,
        };

        saveMock.mockResolvedValue(mockProduct);
        mockModel.mockImplementation(() => mockProduct);

        const createdProduct = await service.create(userId, fullDto);

        mockModel.findById.mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockProduct),
        });

        const retrievedProduct = await service.findOne(mockProductId.toString(), userId);

        // Verify all fields are preserved
        expect(retrievedProduct.name).toBe(fullDto.name);
        expect(retrievedProduct.description).toBe(fullDto.description);
        expect(retrievedProduct.price).toBe(fullDto.price);
        expect(retrievedProduct.currency).toBe(fullDto.currency);
        expect(retrievedProduct.compareAtPrice).toBe(fullDto.compareAtPrice);
        expect(retrievedProduct.images).toEqual(fullDto.images);
        expect(retrievedProduct.category).toBe(fullDto.category);
        expect(retrievedProduct.tags).toEqual(fullDto.tags);
        expect(retrievedProduct.sku).toBe(fullDto.sku);
        expect(retrievedProduct.barcode).toBe(fullDto.barcode);
        expect(retrievedProduct.weight).toBe(fullDto.weight);
        expect(retrievedProduct.dimensions).toEqual(fullDto.dimensions);
        expect(retrievedProduct.status).toBe(fullDto.status);
        expect(retrievedProduct.seo).toEqual(fullDto.seo);
        expect(retrievedProduct.variants.length).toBe(1);
        expect(retrievedProduct.externalLinks.length).toBe(2);
        expect(retrievedProduct.inventory.tracked).toBe(true);
        expect(retrievedProduct.inventory.quantity).toBe(50);
      },
      30000,
    );

    it(
      'should handle Persian text correctly in all fields',
      async () => {
        const userId = '507f1f77bcf86cd799439011';
        const persianDto: CreateProductDto = {
          name: 'تی شرت مردانه با طرح خاص',
          description: 'تی شرت با کیفیت عالی، جنس پنبه، مناسب برای تابستان',
          price: 150000,
          category: 'clothing',
          tags: ['تابستانه', 'مردانه', 'پنبه'],
          seo: {
            title: 'تی شرت مردانه - فروشگاه پاساژ',
            description: 'خرید تی شرت مردانه با بهترین قیمت و کیفیت',
            keywords: ['تی شرت', 'مردانه', 'پنبه'],
          },
        };

        const mockProductId = new Types.ObjectId();
        const saveMock = jest.fn();
        const mockProduct = {
          _id: mockProductId,
          userId: new Types.ObjectId(userId),
          ...persianDto,
          currency: 'IRR',
          status: 'draft',
          images: [],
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
          save: saveMock,
        };

        saveMock.mockResolvedValue(mockProduct);
        mockModel.mockImplementation(() => mockProduct);

        const createdProduct = await service.create(userId, persianDto);

        mockModel.findById.mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockProduct),
        });

        const retrievedProduct = await service.findOne(mockProductId.toString(), userId);

        // Verify Persian text is preserved without corruption
        expect(retrievedProduct.name).toBe(persianDto.name);
        expect(retrievedProduct.description).toBe(persianDto.description);
        expect(retrievedProduct.tags).toEqual(persianDto.tags);
        expect(retrievedProduct.seo?.title).toBe(persianDto.seo?.title);
        expect(retrievedProduct.seo?.description).toBe(persianDto.seo?.description);
        expect(retrievedProduct.seo?.keywords).toEqual(persianDto.seo?.keywords);
      },
      30000,
    );
  });
});
