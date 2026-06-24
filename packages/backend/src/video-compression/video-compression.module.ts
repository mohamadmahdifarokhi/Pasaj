import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { MongooseModule } from '@nestjs/mongoose';
import { VideoCompressionService } from './video-compression.service';
import { VideoCompressionProcessor } from './video-compression.processor';
import { Content, ContentSchema } from '../schemas/content.schema';
import { ProcessingJob, ProcessingJobSchema } from '../schemas/processing-job.schema';
import { CDNModule } from '../cdn/cdn.module';
import { MetadataModule } from '../metadata/metadata.module';
import { NotificationModule } from '../notifications/notification.module';
import { WatermarkModule } from '../watermark/watermark.module';
import { SearchModule } from '../search/search.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'video-compression',
    }),
    MongooseModule.forFeature([
      { name: Content.name, schema: ContentSchema },
      { name: ProcessingJob.name, schema: ProcessingJobSchema },
    ]),
    CDNModule,
    MetadataModule,
    NotificationModule,
    WatermarkModule,
    SearchModule,
  ],
  providers: [VideoCompressionService, VideoCompressionProcessor],
  exports: [VideoCompressionService],
})
export class VideoCompressionModule {}
