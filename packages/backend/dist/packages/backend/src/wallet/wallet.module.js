"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const wallet_service_1 = require("./wallet.service");
const wallet_controller_1 = require("./wallet.controller");
const zarinpal_service_1 = require("./zarinpal.service");
const wallet_schema_1 = require("../schemas/wallet.schema");
const wallet_schema_2 = require("../schemas/wallet.schema");
const pricing_config_schema_1 = require("../schemas/pricing-config.schema");
const payment_transaction_schema_1 = require("../schemas/payment-transaction.schema");
let WalletModule = class WalletModule {
};
exports.WalletModule = WalletModule;
exports.WalletModule = WalletModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: wallet_schema_1.Wallet.name, schema: wallet_schema_1.WalletSchema },
                { name: wallet_schema_2.WalletTransaction.name, schema: wallet_schema_2.WalletTransactionSchema },
                { name: pricing_config_schema_1.PricingConfig.name, schema: pricing_config_schema_1.PricingConfigSchema },
                { name: payment_transaction_schema_1.PaymentTransaction.name, schema: payment_transaction_schema_1.PaymentTransactionSchema },
            ]),
        ],
        controllers: [wallet_controller_1.WalletController],
        providers: [wallet_service_1.WalletService, zarinpal_service_1.ZarinpalService],
        exports: [wallet_service_1.WalletService, zarinpal_service_1.ZarinpalService],
    })
], WalletModule);
//# sourceMappingURL=wallet.module.js.map