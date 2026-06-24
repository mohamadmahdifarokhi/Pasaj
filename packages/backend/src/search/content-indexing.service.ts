import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { TypesenseService } from './typesense.service';

/**
 * Data required to index a content document in Typesense.
 */
export interface ContentIndexDocument {
  id: string;
  userId: string;
  title: string;
  description?: string;
  type: string;
  tags?: string[];
  category?: string;
  createdAt: Date;
  viewCount: number;
}

/**
 * ContentIndexingService
 *
 * Responsible for keeping the Typesense content index in sync with MongoDB.
 * All mutations are enqueued so that the index is updated within 30 seconds
 * of any content change (Requirement 7.8).
 *
 * The queue provides:
 * - Async, non-blocking indexing so API responses are not delayed
 * - Automatic retries on transient Typesense failures
 * - A guaranteed upper-bound latency of ≤30 s (queue delay is 0 by default)
 */
@Injectable()
export class ContentIndexingService {
  private readonly logger = new Logger(ContentIndexingService.name);

  constructor(
    private readonly typesenseService: TypesenseService,
    @InjectQueue('content-indexing') private readonly indexingQueue: Queue,
  ) {}

  // ─── Public API ────────────────────────────────────────────────────────────

  /**
   * Enqueue an upsert (add or update) operation for a content document.
   * The job will be processed within 30 seconds (Requirement 7.8).
   */
  async scheduleIndex(content: ContentIndexDocument): Promise<void> {
    await this.indexingQueue.add(
      'upsert',
      { content },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
    );
    this.logger.debug(`Scheduled index upsert for content: ${content.id}`);
  }

  /**
   * Enqueue a delete operation for a content document.
   */
  async scheduleDelete(contentId: string): Promise<void> {
    await this.indexingQueue.add(
      'delete',
      { contentId },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
    );
    this.logger.debug(`Scheduled index delete for content: ${contentId}`);
  }

  /**
   * Immediately index a content document (synchronous path).
   * Use this when you need the index to be updated before returning a response,
   * or when called from within a queue processor.
   */
  async indexNow(content: ContentIndexDocument): Promise<void> {
    try {
      await this.typesenseService.indexContent({
        id: content.id,
        userId: content.userId,
        title: content.title,
        description: content.description,
        type: content.type,
        tags: content.tags,
        category: content.category,
        createdAt: content.createdAt,
        viewCount: content.viewCount,
      });
      this.logger.log(`Content indexed successfully: ${content.id}`);
    } catch (error) {
      this.logger.error(`Failed to index content ${content.id}`, error);
      throw error;
    }
  }

  /**
   * Immediately remove a content document from the index.
   * Use this when called from within a queue processor.
   */
  async deleteNow(contentId: string): Promise<void> {
    try {
      await this.typesenseService.deleteContent(contentId);
      this.logger.log(`Content removed from index: ${contentId}`);
    } catch (error) {
      this.logger.error(`Failed to remove content ${contentId} from index`, error);
      throw error;
    }
  }
}
