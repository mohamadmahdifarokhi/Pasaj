import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SubscriptionService } from './subscription.service';
import { SubscriptionController } from './subscription.controller';
import { StorageQuotaMonitorService } from './storage-quota-monitor.service';
import { RenewalNotificationService } from './renewal-notification.service';
import { Subscription, SubscriptionSchema } from '../schemas/subscription.schema';
import { User, UserSchema } from '../schemas/user.schema';
import { Content, ContentSchema } from '../schemas/content.schema';
import { RedisModule } from '../redis/redis.module';
import { NotificationModule } from '../notifications/notification.module';
import { EmailModule } from '../email/email.module';
import { ScheduleModule } from '../utils/safe-require';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Subscription.name, schema: SubscriptionSchema },
      { name: User.name, schema: UserSchema },
      { name: Content.name, schema: ContentSchema },
    ]),
    RedisModule,
    NotificationModule,
    EmailModule,
    ScheduleModule.forRoot(),
  ],
  controllers: [SubscriptionController],
  providers: [SubscriptionService, StorageQuotaMonitorService, RenewalNotificationService],
  exports: [SubscriptionService, StorageQuotaMonitorService, RenewalNotificationService],
})
export class SubscriptionModule {}
