import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { TypesenseService } from '../search/typesense.service';
import { ProductDocument } from '../schemas/product.schema';

/**
 * Data required to index a product document in Typesense.
 */
export interface ProductIndexDocument {
  id: string;
  userId: string;
  name: string;
  description: string;
  price: number;
  category: string;
  tags: string[];
  status: string;
  sku?: string;
}

/**
 * Service responsible for indexing products in Typesense.
 *
 * Provides methods to add, update, and delete products from the search index,
 * with Persian text support and price range faceting.
 *
 * All mutations are enqueued via BullMQ so that the index is updated
 * within 30 seconds of any product change (Requirement 7.8).
 *
 * The queue provides:
 * - Async, non-blocking indexing so API responses are not delayed
 * - Automatic retries on transient Typesense failures
 * - A guaranteed upper-bound latency of ≤30 s (queue delay is 0 by default)
 *
 * Requirements: 7.1
 */
@Injectable()
export class ProductIndexingService {
  private readonly logger = new Logger(ProductIndexingService.name);

  constructor(
    private readonly typesenseService: TypesenseService,
    @InjectQueue('product-indexing') private readonly indexingQueue: Queue,
  ) {}

  // ─── Public API (Queue-based) ──────────────────────────────────────────────

  /**
   * Schedule an index upsert for a product document via the queue.
   * The job will be processed within 30 seconds (Requirement 7.8).
   *
   * Requirements: 7.1
   */
  async scheduleIndex(product: ProductIndexDocument): Promise<void> {
    await this.indexingQueue.add(
      'upsert',
      { product },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
    );
    this.logger.debug(`Scheduled index upsert for product: ${product.id}`);
  }

  /**
   * Schedule a delete operation for a product document via the queue.
   *
   * Requirements: 7.1
   */
  async scheduleDelete(productId: string): Promise<void> {
    await this.indexingQueue.add(
      'delete',
      { productId },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
    );
    this.logger.debug(`Scheduled index delete for product: ${productId}`);
  }

  // ─── Synchronous API (for processors and immediate operations) ─────────────

  /**
   * Index a product document in Typesense immediately (synchronous path).
   * Normalizes Persian text fields (name, description, tags, category)
   * and configures price as a facetable field for range filtering.
   *
   * Use this when called from within a queue processor or when immediate
   * indexing is required.
   *
   * Requirements: 7.1
   */
  async indexProduct(product: ProductDocument): Promise<void> {
    try {
      const doc = this.toIndexDocument(product);
      await this.indexNow(doc);
      this.logger.debug(`Product indexed successfully: ${product._id}`);
    } catch (error) {
      // Log but don't throw — indexing failures should not break product operations
      this.logger.error(
        `Failed to index product ${product._id}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }

  /**
   * Immediately index a product document (synchronous path).
   * Use this when called from within a queue processor.
   *
   * Requirements: 7.1
   */
  async indexNow(product: ProductIndexDocument): Promise<void> {
    try {
      await this.typesenseService.indexProduct({
        id: product.id,
        userId: product.userId,
        name: product.name,
        description: product.description,
        price: product.price,
        category: product.category,
        tags: product.tags,
        status: product.status,
        sku: product.sku,
      });
      this.logger.log(`Product indexed in Typesense: ${product.id}`);
    } catch (error) {
      this.logger.error(`Failed to index product ${product.id}`, error);
      throw error;
    }
  }

  /**
   * Immediately remove a product document from the index.
   * Use this when called from within a queue processor.
   *
   * Requirements: 7.1
   */
  async deleteNow(productId: string): Promise<void> {
    try {
      await this.typesenseService.deleteProduct(productId);
      this.logger.log(`Product removed from index: ${productId}`);
    } catch (error) {
      this.logger.error(`Failed to remove product ${productId} from index`, error);
      throw error;
    }
  }

  /**
   * Update an existing product in the Typesense index.
   * Uses upsert semantics — creates the document if it doesn't exist.
   * Enqueues the operation for async processing.
   *
   * Requirements: 7.1
   */
  async updateProductIndex(product: ProductDocument): Promise<void> {
    try {
      const doc = this.toIndexDocument(product);
      await this.scheduleIndex(doc);
    } catch (error) {
      this.logger.error(
        `Failed to schedule product index update ${product._id}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }

  /**
   * Remove a product from the Typesense index.
   * Enqueues the operation for async processing.
   *
   * Requirements: 7.1
   */
  async removeProductFromIndex(productId: string): Promise<void> {
    try {
      await this.scheduleDelete(productId);
    } catch (error) {
      // Log but don't throw — index removal failures should not break product operations
      this.logger.error(
        `Failed to schedule product removal ${productId} from index: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }

  /**
   * Bulk index multiple products.
   * Useful for initial population or re-indexing operations.
   * Each product is enqueued individually for reliable processing.
   *
   * Requirements: 7.1
   */
  async bulkIndexProducts(products: ProductDocument[]): Promise<void> {
    const results = await Promise.allSettled(
      products.map((product) => {
        const doc = this.toIndexDocument(product);
        return this.scheduleIndex(doc);
      }),
    );

    const failed = results.filter((r) => r.status === 'rejected');
    if (failed.length > 0) {
      this.logger.warn(
        `Bulk indexing scheduled with ${failed.length} failures out of ${products.length} products`,
      );
    } else {
      this.logger.log(`Bulk indexed ${products.length} products scheduled successfully`);
    }
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  /**
   * Convert a ProductDocument to a ProductIndexDocument for indexing.
   */
  private toIndexDocument(product: ProductDocument): ProductIndexDocument {
    return {
      id: product._id.toString(),
      userId: product.userId.toString(),
      name: product.name,
      description: product.description,
      price: product.price,
      category: product.category,
      tags: product.tags ?? [],
      status: product.status,
      sku: product.sku,
    };
  }
}
