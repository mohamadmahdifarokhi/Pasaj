import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bull';
import { ImportJob, ImportJobSchema } from '../schemas/import-job.schema';
import { User, UserSchema } from '../schemas/user.schema';
import { Content, ContentSchema } from '../schemas/content.schema';
import { ImportJobService } from './import-job.service';
import { InstagramImportService } from './instagram-import.service';
import { InstagramImportProcessor } from './instagram-import.processor';
import { ImportBillingService } from './import-billing.service';
import { ImportController } from './import.controller';
import { EmailModule } from '../email/email.module';
import { ScraperModule } from '../scraper/scraper.module';
import { WalletModule } from '../wallet/wallet.module';
import { QueueModule } from '../queue/queue.module';
import { SyncJob, SyncJobSchema } from '../scraper/sync-job.schema';

/**
 * Import Module
 *
 * Provides the ImportJob model, services, Bull processor, and HTTP controller
 * for tracking and processing bulk import jobs.
 *
 * Requirements:
 * - 4.1: Bulk import accessible to Growth/Enterprise tier (task 11.9)
 * - 4.2, 4.3: Instagram scraper (task 11.2)
 * - 4.4: Media download and storage (task 11.4)
 * - 4.6: Completion email notification (task 11.6)
 * - 4.7: Rate limiting and retry logic (task 11.3 — via Bull backoff)
 * - 4.8: Progress tracking (task 11.5)
 * - 15.2, 15.3, 15.6, 15.8: Import billing (task 11.8)
 * - 15.9: Import cancellation (task 11.10)
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ImportJob.name, schema: ImportJobSchema },
      { name: User.name, schema: UserSchema },
      { name: Content.name, schema: ContentSchema },
      { name: SyncJob.name, schema: SyncJobSchema },
    ]),
    BullModule.registerQueue({
      name: 'instagram-import',
    }),
    EmailModule,
    forwardRef(() => ScraperModule),
    WalletModule,
    QueueModule,
  ],
  controllers: [ImportController],
  providers: [
    ImportJobService,
    InstagramImportService,
    ImportBillingService,
    InstagramImportProcessor,
  ],
  exports: [
    ImportJobService,
    InstagramImportService,
    ImportBillingService,
  ],
})
export class ImportModule {}
