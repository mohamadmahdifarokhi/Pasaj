import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client as TypesenseClient } from 'typesense';
import { CollectionCreateSchema } from 'typesense/lib/Typesense/Collections';
import {
  allCollectionSchemas,
  contentCollectionSchema,
  productsCollectionSchema,
} from './typesense.schemas';
import {
  preparePersianTextForIndexing,
  preparePersianSearchQuery,
} from './persian-text.utils';

/**
 * Typesense service for managing search indexes
 * Handles Persian text normalization and search operations
 */
@Injectable()
export class TypesenseService implements OnModuleInit {
  private readonly logger = new Logger(TypesenseService.name);
  private client!: TypesenseClient;

  constructor(private configService: ConfigService) {
    this.initializeClient();
  }

  /**
   * Initialize Typesense client with configuration
   */
  private initializeClient(): void {
    const config: any = {
      nodes: [
        {
          host: this.configService.get<string>('typesense.host', 'localhost'),
          port: this.configService.get<number>('typesense.port', 8108),
          protocol: this.configService.get<string>('typesense.protocol', 'http'),
        },
      ],
      apiKey: this.configService.get<string>('typesense.apiKey', 'xyz'),
      connectionTimeoutSeconds: this.configService.get<number>(
        'typesense.connectionTimeoutSeconds',
        10,
      ),
      numRetries: this.configService.get<number>('typesense.numRetries', 3),
      retryIntervalSeconds: this.configService.get<number>(
        'typesense.retryIntervalSeconds',
        0.1,
      ),
      healthcheckIntervalSeconds: this.configService.get<number>(
        'typesense.healthcheckIntervalSeconds',
        60,
      ),
      logLevel: this.configService.get<string>('typesense.logLevel', 'info'),
    };

    this.client = new TypesenseClient(config);
    this.logger.log('Typesense client initialized');
  }

  /**
   * Initialize collections on module startup
   */
  async onModuleInit() {
    try {
      await this.initializeCollections();
      this.logger.log('Typesense collections initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize Typesense collections', error);
      // Don't throw - allow app to start even if Typesense is unavailable
    }
  }

  /**
   * Initialize all collection schemas
   * Creates collections if they don't exist, updates if schema changed
   */
  async initializeCollections(): Promise<void> {
    for (const schema of allCollectionSchemas) {
      try {
        await this.createOrUpdateCollection(schema);
      } catch (error) {
        this.logger.error(
          `Failed to initialize collection ${schema.name}`,
          error,
        );
        throw error;
      }
    }
  }

  /**
   * Create or update a collection
   * If collection exists with different schema, it will be recreated
   */
  private async createOrUpdateCollection(
    schema: CollectionCreateSchema,
  ): Promise<void> {
    try {
      // Try to retrieve existing collection
      const existingCollection = await this.client
        .collections(schema.name)
        .retrieve();

      // Check if schema matches
      const schemaMatches = this.compareSchemas(existingCollection, schema);

      if (!schemaMatches) {
        this.logger.warn(
          `Collection ${schema.name} schema mismatch, recreating...`,
        );
        await this.client.collections(schema.name).delete();
        await this.client.collections().create(schema);
        this.logger.log(`Collection ${schema.name} recreated`);
      } else {
        this.logger.log(`Collection ${schema.name} already exists and is up to date`);
      }
    } catch (error: any) {
      // Collection doesn't exist, create it
      if (error?.httpStatus === 404) {
        await this.client.collections().create(schema);
        this.logger.log(`Collection ${schema.name} created`);
      } else {
        throw error;
      }
    }
  }

  /**
   * Compare two schemas to check if they match
   */
  private compareSchemas(
    existing: any,
    desired: CollectionCreateSchema,
  ): boolean {
    // Compare field count
    if (!desired.fields || existing.fields.length !== desired.fields.length) {
      return false;
    }

    // Compare each field
    for (const desiredField of desired.fields) {
      const existingField = existing.fields.find(
        (f: any) => f.name === desiredField.name,
      );

      if (!existingField) {
        return false;
      }

      // Compare field properties
      if (
        existingField.type !== desiredField.type ||
        existingField.facet !== desiredField.facet
      ) {
        return false;
      }
    }

    return true;
  }

  /**
   * Get Typesense client instance
   */
  getClient(): TypesenseClient {
    return this.client;
  }

  /**
   * Index a content document
   */
  async indexContent(content: {
    id: string;
    userId: string;
    title: string;
    description?: string;
    type: string;
    tags?: string[];
    category?: string;
    createdAt: Date;
    viewCount: number;
  }): Promise<void> {
    try {
      const document = {
        id: content.id,
        userId: content.userId,
        title: preparePersianTextForIndexing(content.title),
        description: content.description
          ? preparePersianTextForIndexing(content.description)
          : undefined,
        type: content.type,
        tags: content.tags?.map(preparePersianTextForIndexing),
        category: content.category
          ? preparePersianTextForIndexing(content.category)
          : undefined,
        createdAt: Math.floor(content.createdAt.getTime() / 1000),
        viewCount: content.viewCount,
      };

      await this.client
        .collections(contentCollectionSchema.name)
        .documents()
        .upsert(document);

      this.logger.debug(`Indexed content: ${content.id}`);
    } catch (error) {
      this.logger.error(`Failed to index content ${content.id}`, error);
      throw error;
    }
  }

  /**
   * Index a product document
   */
  async indexProduct(product: {
    id: string;
    userId: string;
    name: string;
    description: string;
    price: number;
    category: string;
    tags?: string[];
    status: string;
    sku?: string;
  }): Promise<void> {
    try {
      const document = {
        id: product.id,
        userId: product.userId,
        name: preparePersianTextForIndexing(product.name),
        description: preparePersianTextForIndexing(product.description),
        price: product.price,
        category: preparePersianTextForIndexing(product.category),
        tags: product.tags?.map(preparePersianTextForIndexing),
        status: product.status,
        sku: product.sku,
      };

      await this.client
        .collections(productsCollectionSchema.name)
        .documents()
        .upsert(document);

      this.logger.debug(`Indexed product: ${product.id}`);
    } catch (error) {
      this.logger.error(`Failed to index product ${product.id}`, error);
      throw error;
    }
  }

  /**
   * Search content with Persian text support
   * Supports date range filtering via Unix timestamps (Requirements: 7.6)
   */
  async searchContent(params: {
    query: string;
    userId?: string;
    type?: string[];
    tags?: string[];
    category?: string;
    dateRange?: { start: string; end: string };
    page?: number;
    perPage?: number;
  }) {
    try {
      const searchQuery = preparePersianSearchQuery(params.query);

      const searchParams: any = {
        q: searchQuery,
        query_by: 'title,description,tags,category',
        sort_by: 'viewCount:desc',
        page: params.page || 1,
        per_page: params.perPage || 20,
        // Persian fuzzy matching - up to 2 character differences
        num_typos: 2,
        typo_tokens_threshold: 1,
        // Enable faceting for filters (Requirement 7.6)
        facet_by: 'type,tags,category',
        max_facet_values: 50,
      };

      // Add filters
      const filters: string[] = [];
      if (params.userId) {
        filters.push(`userId:=${params.userId}`);
      }
      if (params.type && params.type.length > 0) {
        filters.push(`type:[${params.type.join(',')}]`);
      }
      if (params.tags && params.tags.length > 0) {
        const normalizedTags = params.tags.map(preparePersianTextForIndexing);
        filters.push(`tags:[${normalizedTags.join(',')}]`);
      }
      if (params.category) {
        const normalizedCategory = preparePersianTextForIndexing(
          params.category,
        );
        filters.push(`category:=${normalizedCategory}`);
      }
      if (params.dateRange) {
        const startTs = Math.floor(
          new Date(params.dateRange.start).getTime() / 1000,
        );
        const endTs = Math.floor(
          new Date(params.dateRange.end).getTime() / 1000,
        );
        filters.push(`createdAt:[${startTs}..${endTs}]`);
      }

      if (filters.length > 0) {
        searchParams.filter_by = filters.join(' && ');
      }

      const results = await this.client
        .collections(contentCollectionSchema.name)
        .documents()
        .search(searchParams);

      return results;
    } catch (error) {
      this.logger.error('Content search failed', error);
      throw error;
    }
  }

  /**
   * Search products with Persian text support and faceted filtering
   * Supports price range, category, tag, and status filters (Requirements: 7.6)
   */
  async searchProducts(params: {
    query: string;
    userId?: string;
    priceRange?: { min: number; max: number };
    categories?: string[];
    tags?: string[];
    status?: string[];
    dateRange?: { start: string; end: string };
    page?: number;
    perPage?: number;
  }) {
    try {
      const searchQuery = preparePersianSearchQuery(params.query);

      const searchParams: any = {
        q: searchQuery,
        query_by: 'name,description,tags,category,sku',
        sort_by: 'price:asc',
        page: params.page || 1,
        per_page: params.perPage || 20,
        // Persian fuzzy matching - up to 2 character differences
        num_typos: 2,
        typo_tokens_threshold: 1,
        // Enable faceting for filters
        facet_by: 'category,tags,status,price',
        max_facet_values: 100,
      };

      // Add filters
      const filters: string[] = [];
      if (params.userId) {
        filters.push(`userId:=${params.userId}`);
      }
      if (params.priceRange) {
        filters.push(
          `price:[${params.priceRange.min}..${params.priceRange.max}]`,
        );
      }
      if (params.categories && params.categories.length > 0) {
        const normalizedCategories = params.categories.map(
          preparePersianTextForIndexing,
        );
        filters.push(`category:[${normalizedCategories.join(',')}]`);
      }
      if (params.tags && params.tags.length > 0) {
        const normalizedTags = params.tags.map(preparePersianTextForIndexing);
        filters.push(`tags:[${normalizedTags.join(',')}]`);
      }
      if (params.status && params.status.length > 0) {
        filters.push(`status:[${params.status.join(',')}]`);
      }

      if (filters.length > 0) {
        searchParams.filter_by = filters.join(' && ');
      }

      const results = await this.client
        .collections(productsCollectionSchema.name)
        .documents()
        .search(searchParams);

      return results;
    } catch (error) {
      this.logger.error('Product search failed', error);
      throw error;
    }
  }

  /**
   * Delete content from index
   */
  async deleteContent(contentId: string): Promise<void> {
    try {
      await this.client
        .collections(contentCollectionSchema.name)
        .documents(contentId)
        .delete();

      this.logger.debug(`Deleted content from index: ${contentId}`);
    } catch (error: any) {
      if (error?.httpStatus !== 404) {
        this.logger.error(`Failed to delete content ${contentId}`, error);
        throw error;
      }
    }
  }

  /**
   * Delete product from index
   */
  async deleteProduct(productId: string): Promise<void> {
    try {
      await this.client
        .collections(productsCollectionSchema.name)
        .documents(productId)
        .delete();

      this.logger.debug(`Deleted product from index: ${productId}`);
    } catch (error: any) {
      if (error?.httpStatus !== 404) {
        this.logger.error(`Failed to delete product ${productId}`, error);
        throw error;
      }
    }
  }

  /**
   * Get search suggestions for autocomplete
   */
  async getSuggestions(
    query: string,
    collection: 'content' | 'products',
  ): Promise<string[]> {
    try {
      const searchQuery = preparePersianSearchQuery(query);

      const searchParams = {
        q: searchQuery,
        query_by: collection === 'content' ? 'title,tags' : 'name,tags',
        per_page: 5,
        num_typos: 1,
      };

      const results = await this.client
        .collections(collection === 'content' ? 'content' : 'products')
        .documents()
        .search(searchParams);

      // Extract unique suggestions from results
      const suggestions = new Set<string>();
      results.hits?.forEach((hit: any) => {
        if (hit.document.title) suggestions.add(hit.document.title);
        if (hit.document.name) suggestions.add(hit.document.name);
        if (hit.document.tags) {
          hit.document.tags.forEach((tag: string) => suggestions.add(tag));
        }
      });

      return Array.from(suggestions).slice(0, 5);
    } catch (error) {
      this.logger.error('Failed to get suggestions', error);
      return [];
    }
  }

  /**
   * Health check - verify Typesense is accessible
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.client.health.retrieve();
      return true;
    } catch (error) {
      this.logger.error('Typesense health check failed', error);
      return false;
    }
  }

  /**
   * Get collection statistics
   */
  async getCollectionStats(collectionName: string) {
    try {
      return await this.client.collections(collectionName).retrieve();
    } catch (error) {
      this.logger.error(
        `Failed to get stats for collection ${collectionName}`,
        error,
      );
      throw error;
    }
  }
}
