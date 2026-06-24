import { Injectable, Logger } from '@nestjs/common';
import { ReplicationQueueService } from './replication-queue.service';
import { AddReplicationJobOptions } from './replication.types';

/**
 * BidirectionalSyncService
 *
 * Orchestrates the bidirectional content synchronization between the Iran
 * server and the foreign server (Germany/Netherlands).
 *
 * Sync directions:
 * - iran_to_foreign: Content uploaded on Iran server is replicated to foreign CDN
 * - foreign_to_iran: Content scraped on foreign server is synced back to Iran DB
 *
 * Both directions target a 5-minute replication SLA (requirement 11.2, 11.3).
 * Retry policy: exponential backoff up to 24 hours (requirement 11.4).
 *
 * Requirements: 11.2, 11.3, 11.4
 */
@Injectable()
export class BidirectionalSyncService {
  private readonly logger = new Logger(BidirectionalSyncService.name);

  constructor(private readonly replicationQueueService: ReplicationQueueService) {}

  /**
   * Trigger replication of newly uploaded content from Iran to foreign server.
   *
   * Called by the upload/content service after a file is stored on ArvanCloud.
   * Requirements: 11.2, 11.6 (new content gets higher priority)
   *
   * @param params - Content metadata required to perform replication
   */
  async syncFromIranToForeign(params: {
    contentId: string;
    userId: string;
    fileUrl: string;
    fileName: string;
    contentType: string;
    checksumSha256: string;
    fileSize: number;
    contentCreatedAt?: Date;
    metadata?: { title?: string; type?: 'video' | 'image'; originalSource?: 'upload' | 'instagram' | 'scrape' };
  }): Promise<string> {
    this.logger.log(
      `Triggering iran→foreign replication for content ${params.contentId}`,
    );

    const options: AddReplicationJobOptions = {
      contentId: params.contentId,
      userId: params.userId,
      direction: 'iran_to_foreign',
      sourceFileUrl: params.fileUrl,
      fileName: params.fileName,
      contentType: params.contentType,
      checksumSha256: params.checksumSha256,
      fileSize: params.fileSize,
      isNewContent: true,
      contentCreatedAt: params.contentCreatedAt || new Date(),
      metadata: params.metadata,
    };

    const jobId = await this.replicationQueueService.addToQueue(options);

    this.logger.log(
      `Iran→foreign replication job ${jobId} queued for content ${params.contentId}`,
    );

    return jobId;
  }

  /**
   * Trigger replication of content from foreign server to Iran server.
   *
   * Called by the foreign server scraper after downloading and storing content
   * on Bunny.net CDN. The Iran server receives a metadata sync notification
   * so it can create/update the Content record with the CDN URLs.
   *
   * Requirements: 11.2, 11.3
   *
   * @param params - Content metadata to sync back to Iran
   */
  async syncFromForeignToIran(params: {
    contentId: string;
    userId: string;
    fileUrl: string;
    fileName: string;
    contentType: string;
    checksumSha256: string;
    fileSize: number;
    contentCreatedAt?: Date;
    isHistorical?: boolean;
    metadata?: { title?: string; type?: 'video' | 'image'; originalSource?: 'upload' | 'instagram' | 'scrape' };
  }): Promise<string> {
    this.logger.log(
      `Triggering foreign→iran replication for content ${params.contentId}`,
    );

    const options: AddReplicationJobOptions = {
      contentId: params.contentId,
      userId: params.userId,
      direction: 'foreign_to_iran',
      sourceFileUrl: params.fileUrl,
      fileName: params.fileName,
      contentType: params.contentType,
      checksumSha256: params.checksumSha256,
      fileSize: params.fileSize,
      isNewContent: !params.isHistorical,
      contentCreatedAt: params.contentCreatedAt || new Date(),
      metadata: params.metadata,
    };

    const jobId = await this.replicationQueueService.addToQueue(options);

    this.logger.log(
      `Foreign→iran replication job ${jobId} queued for content ${params.contentId}`,
    );

    return jobId;
  }

  /**
   * Trigger bidirectional replication for a content item.
   *
   * Used after bulk import: content scraped on foreign server needs to reach
   * both the Bunny.net CDN (foreign) and the Iran database (foreign→iran).
   *
   * Requirements: 11.2, 11.3
   */
  async syncBidirectional(params: {
    contentId: string;
    userId: string;
    iranFileUrl: string;
    foreignFileUrl: string;
    fileName: string;
    contentType: string;
    checksumSha256: string;
    fileSize: number;
    contentCreatedAt?: Date;
    metadata?: { title?: string; type?: 'video' | 'image'; originalSource?: 'upload' | 'instagram' | 'scrape' };
  }): Promise<{ iranToForeignJobId: string; foreignToIranJobId: string }> {
    const [iranToForeignJobId, foreignToIranJobId] = await Promise.all([
      this.syncFromIranToForeign({
        contentId: params.contentId,
        userId: params.userId,
        fileUrl: params.iranFileUrl,
        fileName: params.fileName,
        contentType: params.contentType,
        checksumSha256: params.checksumSha256,
        fileSize: params.fileSize,
        contentCreatedAt: params.contentCreatedAt,
        metadata: params.metadata,
      }),
      this.syncFromForeignToIran({
        contentId: params.contentId,
        userId: params.userId,
        fileUrl: params.foreignFileUrl,
        fileName: params.fileName,
        contentType: params.contentType,
        checksumSha256: params.checksumSha256,
        fileSize: params.fileSize,
        contentCreatedAt: params.contentCreatedAt,
        metadata: params.metadata,
      }),
    ]);

    return { iranToForeignJobId, foreignToIranJobId };
  }

  /**
   * Get the combined replication status for a content item.
   *
   * Requirements: 11.7 (track replication status per content item)
   */
  async getReplicationStatus(contentId: string) {
    return this.replicationQueueService.getContentReplicationStatus(contentId);
  }

  /**
   * Manually retry a failed replication in either direction.
   *
   * Requirements: 11.4 (exponential backoff retry up to 24 hours)
   */
  async retryReplication(
    contentId: string,
    direction: 'iran_to_foreign' | 'foreign_to_iran',
  ): Promise<boolean> {
    this.logger.log(
      `Manually retrying ${direction} replication for content ${contentId}`,
    );
    return this.replicationQueueService.retryFailed(contentId, direction);
  }
}
