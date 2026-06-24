import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { WalletService } from './wallet.service';
import { WalletController } from './wallet.controller';
import { ZarinpalService } from './zarinpal.service';
import { Wallet, WalletSchema } from '../schemas/wallet.schema';
import { WalletTransaction, WalletTransactionSchema } from '../schemas/wallet.schema';
import { PricingConfig, PricingConfigSchema } from '../schemas/pricing-config.schema';
import { PaymentTransaction, PaymentTransactionSchema } from '../schemas/payment-transaction.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Wallet.name, schema: WalletSchema },
      { name: WalletTransaction.name, schema: WalletTransactionSchema },
      { name: PricingConfig.name, schema: PricingConfigSchema },
      { name: PaymentTransaction.name, schema: PaymentTransactionSchema },
    ]),
  ],
  controllers: [WalletController],
  providers: [WalletService, ZarinpalService],
  exports: [WalletService, ZarinpalService],
})
export class WalletModule {}
