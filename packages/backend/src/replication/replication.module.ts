import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { ReplicationQueueService } from './replication-queue.service';
import { ReplicationQueueProcessor } from './replication-queue.processor';
import { BidirectionalSyncService } from './bidirectional-sync.service';
import { DataIntegrityService } from './data-integrity.service';
import { ReplicationMonitorService } from './replication-monitor.service';
import { TransferCompressionService } from './transfer-compression.service';
import {
  ReplicationRecord,
  ReplicationRecordSchema,
} from './schemas/replication-record.schema';
import { ScraperModule } from '../scraper/scraper.module';
import { ScheduleModule } from '../utils/safe-require';

// eslint-disable-next-line @typescript-eslint/no-require-imports

/**
 * ReplicationModule manages the content replication queue system.
 *
 * Responsibilities:
 * - BullMQ queue for content replication jobs
 * - Priority-based job scheduling (new content > historical)
 * - Replication status tracking per content item
 * - Retry logic with exponential backoff
 * - Bidirectional Iran ↔ foreign server sync
 * - SHA-256 data integrity verification
 * - Queue monitoring and alerting
 * - Transfer compression for bandwidth savings
 *
 * Requirements: 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.10
 */
@Module({
  imports: [
    ConfigModule,
    ScheduleModule.forRoot(),
    BullModule.registerQueue({
      name: 'content-replication',
      defaultJobOptions: {
        attempts: 5,
        backoff: {
          type: 'exponential',
          delay: 60000, // 1 minute base delay; 60s, 5m, 15m, 45m, ~2.25h
        },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    }),
    MongooseModule.forFeature([
      { name: ReplicationRecord.name, schema: ReplicationRecordSchema },
    ]),
    ScraperModule,
  ],
  providers: [
    ReplicationQueueService,
    ReplicationQueueProcessor,
    BidirectionalSyncService,
    DataIntegrityService,
    ReplicationMonitorService,
    TransferCompressionService,
  ],
  exports: [
    ReplicationQueueService,
    BidirectionalSyncService,
    DataIntegrityService,
    ReplicationMonitorService,
    TransferCompressionService,
  ],
})
export class ReplicationModule {}
