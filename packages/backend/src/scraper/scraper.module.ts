import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ScraperService } from './scraper.service';
import { ScraperController } from './scraper.controller';
import { BunnyNetService } from './bunnynet.service';
import { ServerCommunicationService } from './server-communication.service';
import { InstagramImportScraperService } from './instagram-import-scraper.service';
import { ApifyInstagramService } from './apify-instagram.service';
import { HikerApiService } from './hikerapi.service';
import { InstagramSyncService } from './instagram-sync.service';
import { SyncProcessorService } from './sync-processor.service';
import { InstagramRefreshScheduler } from './instagram-refresh.scheduler';
import { ImportModule } from '../import/import.module';
import { WalletModule } from '../wallet/wallet.module';
import { QueueModule } from '../queue/queue.module';
import { StorageModule } from '../storage/storage.module';
import { Content, ContentSchema } from '../schemas/content.schema';
import { User, UserSchema } from '../schemas/user.schema';
import { SyncJob, SyncJobSchema } from './sync-job.schema';

@Module({
  imports: [
    ConfigModule,
    forwardRef(() => ImportModule),
    forwardRef(() => WalletModule),
    QueueModule,
    StorageModule,
    MongooseModule.forFeature([
      { name: Content.name, schema: ContentSchema },
      { name: User.name, schema: UserSchema },
      { name: SyncJob.name, schema: SyncJobSchema },
    ]),
  ],
  controllers: [ScraperController],
  providers: [
    ScraperService,
    BunnyNetService,
    ServerCommunicationService,
    InstagramImportScraperService,
    ApifyInstagramService,
    HikerApiService,
    InstagramSyncService,
    SyncProcessorService,
    InstagramRefreshScheduler,
  ],
  exports: [
    ScraperService,
    BunnyNetService,
    ServerCommunicationService,
    InstagramImportScraperService,
    ApifyInstagramService,
    HikerApiService,
    InstagramSyncService,
  ],
})
export class ScraperModule {}
