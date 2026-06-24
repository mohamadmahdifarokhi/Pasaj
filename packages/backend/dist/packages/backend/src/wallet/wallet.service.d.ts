import { Model } from 'mongoose';
import { WalletDocument, WalletTransactionDocument } from '../schemas/wallet.schema';
import { PricingConfigDocument } from '../schemas/pricing-config.schema';
export declare class WalletService {
    private readonly walletModel;
    private readonly txModel;
    private readonly pricingModel;
    private readonly logger;
    constructor(walletModel: Model<WalletDocument>, txModel: Model<WalletTransactionDocument>, pricingModel: Model<PricingConfigDocument>);
    getOrCreateWallet(userId: string): Promise<WalletDocument>;
    getBalance(userId: string): Promise<number>;
    topUp(userId: string, amount: number, description?: string): Promise<WalletDocument>;
    chargeForIntegration(userId: string, fileSizeBytes: number, referenceId?: string, referenceType?: 'content' | 'import_job'): Promise<{
        charged: number;
        balanceAfter: number;
    }>;
    chargeFixed(userId: string, amount: number, description: string, referenceType?: 'content' | 'import_job'): Promise<{
        charged: number;
        balanceAfter: number;
    }>;
    calculateCost(fileSizeMB: number, pricing: PricingConfigDocument): number;
    getTransactions(userId: string, page?: number, limit?: number): Promise<{
        transactions: WalletTransactionDocument[];
        total: number;
    }>;
    getPricingConfig(): Promise<PricingConfigDocument>;
    updatePricingConfig(updates: Partial<{
        integrationPricingTiers: PricingConfigDocument['integrationPricingTiers'];
        minimumChargeIRR: number;
        freeMonthlyUploadMB: number;
        integrationBillingEnabled: boolean;
        overageRatePerGBIRR: number;
    }>): Promise<PricingConfigDocument>;
    previewCost(fileSizeBytes: number): Promise<{
        fileSizeMB: number;
        cost: number;
        tier: string;
    }>;
}
//# sourceMappingURL=wallet.service.d.ts.map