import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { TypesenseService } from './typesense.service';
import { ContentIndexDocument } from './content-indexing.service';

/**
 * BullMQ processor for the content-indexing queue.
 *
 * Handles two job types:
 *  - 'upsert': index (add or update) a content document
 *  - 'delete': remove a content document from the index
 *
 * Jobs are processed within 30 seconds of being enqueued (Requirement 7.8).
 */
@Processor('content-indexing')
export class ContentIndexingProcessor {
  private readonly logger = new Logger(ContentIndexingProcessor.name);

  constructor(private readonly typesenseService: TypesenseService) {}

  @Process('upsert')
  async handleUpsert(job: Job<{ content: ContentIndexDocument }>): Promise<void> {
    const { content } = job.data;
    this.logger.debug(`Processing upsert job for content: ${content.id}`);

    await this.typesenseService.indexContent({
      id: content.id,
      userId: content.userId,
      title: content.title,
      description: content.description,
      type: content.type,
      tags: content.tags,
      category: content.category,
      createdAt: new Date(content.createdAt), // Deserialised from JSON
      viewCount: content.viewCount,
    });

    this.logger.log(`Content upserted in index: ${content.id}`);
  }

  @Process('delete')
  async handleDelete(job: Job<{ contentId: string }>): Promise<void> {
    const { contentId } = job.data;
    this.logger.debug(`Processing delete job for content: ${contentId}`);

    await this.typesenseService.deleteContent(contentId);

    this.logger.log(`Content deleted from index: ${contentId}`);
  }
}
