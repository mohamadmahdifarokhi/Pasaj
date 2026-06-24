import { Response } from 'express';
import { WalletService } from './wallet.service';
import { ZarinpalService } from './zarinpal.service';
import { Model } from 'mongoose';
import { PaymentTransactionDocument } from '../schemas/payment-transaction.schema';
export declare class WalletController {
    private readonly walletService;
    private readonly zarinpalService;
    private readonly paymentTxModel;
    private readonly logger;
    constructor(walletService: WalletService, zarinpalService: ZarinpalService, paymentTxModel: Model<PaymentTransactionDocument>);
    getWallet(req: any): Promise<{
        balance: any;
        totalCharged: any;
        totalTopUp: any;
    }>;
    getTransactions(req: any, page: number, limit: number): Promise<{
        transactions: import("../schemas/wallet.schema").WalletTransactionDocument[];
        total: number;
    }>;
    topUp(req: any, body: {
        amount: number;
        description?: string;
    }): Promise<import("../schemas/wallet.schema").WalletDocument>;
    topupRequest(req: any, body: {
        amount: number;
    }): Promise<{
        gatewayUrl: string;
        authority: string;
    }>;
    topupVerify(authority: string, status: string, res: Response): Promise<void>;
    previewCost(sizeBytes: number): Promise<{
        fileSizeMB: number;
        cost: number;
        tier: string;
    }>;
    getPricing(): Promise<import("../schemas/pricing-config.schema").PricingConfigDocument>;
    updatePricing(body: any): Promise<import("../schemas/pricing-config.schema").PricingConfigDocument>;
}
//# sourceMappingURL=wallet.controller.d.ts.map