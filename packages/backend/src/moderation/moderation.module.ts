import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ModerationController } from './moderation.controller';
import { ModerationService } from './moderation.service';
import { ContentFilterService } from './content-filter.service';
import { ComplianceMonitorService } from './compliance-monitor.service';
import { ModerationRecord, ModerationSchema } from '../schemas/moderation.schema';
import { Content, ContentSchema } from '../schemas/content.schema';
import { User, UserSchema } from '../schemas/user.schema';
import { EmailModule } from '../email/email.module';
import { ScheduleModule } from '../utils/safe-require';

/**
 * ModerationModule
 *
 * Requirements: 21.1–21.10
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ModerationRecord.name, schema: ModerationSchema },
      { name: Content.name, schema: ContentSchema },
      { name: User.name, schema: UserSchema },
    ]),
    EmailModule,
    ScheduleModule.forRoot(),
  ],
  controllers: [ModerationController],
  providers: [ModerationService, ContentFilterService, ComplianceMonitorService],
  exports: [ModerationService, ContentFilterService, ComplianceMonitorService],
})
export class ModerationModule {}
