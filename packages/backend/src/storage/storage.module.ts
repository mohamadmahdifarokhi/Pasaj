import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StorageService } from './storage.service';
import { StorageController } from './storage.controller';
import { StorageAbstractionService } from './storage-abstraction.service';
import { MediaDownloadService } from './media-download.service';
import { GitHubSyncScheduler } from './github-sync.scheduler';
import { Content, ContentSchema } from '../schemas/content.schema';
import { RedisModule } from '../redis/redis.module';
import { ScheduleModule } from '../utils/safe-require';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Content.name, schema: ContentSchema }]),
    RedisModule,
    ScheduleModule.forRoot(),
  ],
  controllers: [StorageController],
  providers: [StorageService, StorageAbstractionService, MediaDownloadService, GitHubSyncScheduler],
  exports: [StorageService, StorageAbstractionService, MediaDownloadService],
})
export class StorageModule {}
