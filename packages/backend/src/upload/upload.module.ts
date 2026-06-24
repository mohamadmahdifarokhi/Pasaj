import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';
import { FileFormatValidatorService } from './file-format-validator.service';
import { FileUploadSecurityService } from './file-upload-security.service';
import { FileQuarantineService } from './file-quarantine.service';
import { MalwareScanService } from './malware-scan.service';
import { ExifStripService } from './exif-strip.service';
import { UploadSecurityInterceptor } from './upload-security.interceptor';
import { UploadSession, UploadSessionSchema } from '../schemas/upload-session.schema';
import { BatchUploadSession, BatchUploadSessionSchema } from '../schemas/batch-upload-session.schema';
import { User, UserSchema } from '../schemas/user.schema';
import { Content, ContentSchema } from '../schemas/content.schema';
import { RedisModule } from '../redis';
import { StorageModule } from '../storage/storage.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import { SearchModule } from '../search/search.module';

/**
 * Upload Module
 * Handles chunked file uploads with progress tracking
 * Requirements: 3.1, 3.2, 3.8 (Auto-Upload System with batch support)
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: UploadSession.name, schema: UploadSessionSchema },
      { name: BatchUploadSession.name, schema: BatchUploadSessionSchema },
      { name: User.name, schema: UserSchema },
      { name: Content.name, schema: ContentSchema },
    ]),
    RedisModule,
    StorageModule,
    SubscriptionModule,
    SearchModule,
  ],
  controllers: [UploadController],
  providers: [
    UploadService,
    FileFormatValidatorService,
    FileUploadSecurityService,
    FileQuarantineService,
    MalwareScanService,
    ExifStripService,
    UploadSecurityInterceptor,
  ],
  exports: [
    UploadService,
    FileFormatValidatorService,
    FileUploadSecurityService,
    FileQuarantineService,
    MalwareScanService,
    ExifStripService,
  ],
})
export class UploadModule {}
