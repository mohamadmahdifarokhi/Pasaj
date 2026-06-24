import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { TypesenseService } from '../search/typesense.service';
import { ProductIndexDocument } from './product-indexing.service';

/**
 * BullMQ processor for the product-indexing queue.
 *
 * Handles two job types:
 *  - 'upsert': index (add or update) a product document in Typesense
 *  - 'delete': remove a product document from the Typesense index
 *
 * Jobs are processed within 30 seconds of being enqueued (Requirement 7.8).
 * Supports Persian text fields (name, description, tags, category) and
 * price range faceting (Requirement 7.1).
 */
@Processor('product-indexing')
export class ProductIndexingProcessor {
  private readonly logger = new Logger(ProductIndexingProcessor.name);

  constructor(private readonly typesenseService: TypesenseService) {}

  @Process('upsert')
  async handleUpsert(job: Job<{ product: ProductIndexDocument }>): Promise<void> {
    const { product } = job.data;
    this.logger.debug(`Processing upsert job for product: ${product.id}`);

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

    this.logger.log(`Product upserted in index: ${product.id}`);
  }

  @Process('delete')
  async handleDelete(job: Job<{ productId: string }>): Promise<void> {
    const { productId } = job.data;
    this.logger.debug(`Processing delete job for product: ${productId}`);

    await this.typesenseService.deleteProduct(productId);

    this.logger.log(`Product deleted from index: ${productId}`);
  }
}
