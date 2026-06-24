import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { MarketingController } from './marketing.controller';
import { ClaimService } from './claim.service';
import { ReferralService } from './referral.service';

import { ClaimLead, ClaimLeadSchema } from '../schemas/claim-lead.schema';
import {
  ReferralCode,
  ReferralCodeSchema,
  ReferralEvent,
  ReferralEventSchema,
} from '../schemas/referral.schema';
import { MarketingConfig, MarketingConfigSchema } from '../schemas/marketing-config.schema';
import { User, UserSchema } from '../schemas/user.schema';
import { Content, ContentSchema } from '../schemas/content.schema';

import { StorefrontsModule } from '../storefronts/storefronts.module';
import { ShortLinkModule } from '../short-link/short-link.module';
import { WalletModule } from '../wallet/wallet.module';
import { ScraperModule } from '../scraper/scraper.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ClaimLead.name, schema: ClaimLeadSchema },
      { name: ReferralCode.name, schema: ReferralCodeSchema },
      { name: ReferralEvent.name, schema: ReferralEventSchema },
      { name: MarketingConfig.name, schema: MarketingConfigSchema },
      { name: User.name, schema: UserSchema },
      { name: Content.name, schema: ContentSchema },
    ]),
    StorefrontsModule,
    ShortLinkModule,
    WalletModule,
    forwardRef(() => ScraperModule),
  ],
  controllers: [MarketingController],
  providers: [ClaimService, ReferralService],
  exports: [ClaimService, ReferralService],
})
export class MarketingModule {}
