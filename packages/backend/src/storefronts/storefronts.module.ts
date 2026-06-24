import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StorefrontsController } from './storefronts.controller';
import { StorefrontsService } from './storefronts.service';
import { BrandingAssetService } from './branding-asset.service';
import { DnsVerificationService } from './dns-verification.service';
import { SslProvisioningService } from './ssl-provisioning.service';
import { DomainMonitorService } from './domain-monitor.service';
import { Storefront, StorefrontSchema } from '../schemas/storefront.schema';
import { User, UserSchema } from '../schemas/user.schema';
import { AuthModule } from '../auth/auth.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import { EmailModule } from '../email/email.module';
import { ScheduleModule } from '../utils/safe-require';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Storefront.name, schema: StorefrontSchema },
      { name: User.name, schema: UserSchema },
    ]),
    forwardRef(() => AuthModule),
    SubscriptionModule,
    EmailModule,
    ScheduleModule.forRoot(),
  ],
  controllers: [StorefrontsController],
  providers: [
    StorefrontsService,
    BrandingAssetService,
    DnsVerificationService,
    SslProvisioningService,
    DomainMonitorService,
  ],
  exports: [StorefrontsService, DnsVerificationService, SslProvisioningService],
})
export class StorefrontsModule {}
