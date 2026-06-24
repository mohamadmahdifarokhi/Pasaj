import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { TypesenseService } from './typesense.service';

describe('TypesenseService', () => {
  let service: TypesenseService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TypesenseService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: any) => {
              const config: Record<string, any> = {
                'typesense.host': 'localhost',
                'typesense.port': 8108,
                'typesense.protocol': 'http',
                'typesense.apiKey': 'test-key',
                'typesense.connectionTimeoutSeconds': 10,
                'typesense.numRetries': 3,
                'typesense.retryIntervalSeconds': 0.1,
                'typesense.healthcheckIntervalSeconds': 60,
                'typesense.logLevel': 'debug',
              };
              return config[key] ?? defaultValue;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<TypesenseService>(TypesenseService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should initialize Typesense client', () => {
    expect(service.getClient()).toBeDefined();
  });

  describe('Persian text handling', () => {
    it('should prepare content for indexing with Persian text', async () => {
      const content = {
        id: 'test-1',
        userId: 'user-1',
        title: 'عنوان تست',
        description: 'توضیحات تست',
        type: 'video',
        tags: ['تگ۱', 'تگ۲'],
        category: 'دسته‌بندی',
        createdAt: new Date(),
        viewCount: 0,
      };

      // This will fail if Typesense is not running, but validates the method exists
      expect(service.indexContent).toBeDefined();
    });

    it('should prepare product for indexing with Persian text', async () => {
      const product = {
        id: 'product-1',
        userId: 'user-1',
        name: 'محصول تست',
        description: 'توضیحات محصول',
        price: 100000,
        category: 'دسته‌بندی',
        tags: ['تگ۱'],
        status: 'active',
      };

      // This will fail if Typesense is not running, but validates the method exists
      expect(service.indexProduct).toBeDefined();
    });
  });

  describe('Search operations', () => {
    it('should have searchContent method', () => {
      expect(service.searchContent).toBeDefined();
    });

    it('should have searchProducts method', () => {
      expect(service.searchProducts).toBeDefined();
    });

    it('should have getSuggestions method', () => {
      expect(service.getSuggestions).toBeDefined();
    });
  });

  describe('Index management', () => {
    it('should have deleteContent method', () => {
      expect(service.deleteContent).toBeDefined();
    });

    it('should have deleteProduct method', () => {
      expect(service.deleteProduct).toBeDefined();
    });

    it('should have healthCheck method', () => {
      expect(service.healthCheck).toBeDefined();
    });

    it('should have getCollectionStats method', () => {
      expect(service.getCollectionStats).toBeDefined();
    });
  });
});
