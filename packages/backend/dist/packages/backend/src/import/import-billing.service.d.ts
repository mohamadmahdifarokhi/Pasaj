import { ImportJobDocument } from '../schemas/import-job.schema';
export declare const IMPORT_PRICING: {
    readonly BASE_RATE_IRR_PER_GB: 650000;
    readonly PREMIUM_RATE_IRR_PER_GB: 850000;
    readonly FREE_ALLOWANCE_BYTES: number;
};
export interface ImportBillingEstimate {
    estimatedBytes: number;
    estimatedGB: number;
    estimatedCostIRR: number;
    maxCostIRR: number;
    isFreeAllowance: boolean;
    pricingDetails: {
        baseRateIRRPerGB: number;
        premiumRateIRRPerGB: number;
        freeAllowanceGB: number;
    };
}
export interface ImportBillingInvoice {
    jobId: string;
    userId: string;
    actualBytes: number;
    actualGB: number;
    totalCostIRR: number;
    itemsImported: number;
    itemsFailed: number;
    createdAt: Date;
    breakdown: {
        freeAllowanceUsedGB: number;
        billableGB: number;
        rateIRRPerGB: number;
    };
}
export declare class ImportBillingService {
    private readonly logger;
    estimateImportCost(estimatedPostCount: number, contentTypes: ('posts' | 'reels' | 'stories')[]): ImportBillingEstimate;
    calculateImportBilling(job: ImportJobDocument, actualBytesTransferred: number): ImportBillingInvoice;
    calculateCancellationRefund(originalInvoice: ImportBillingInvoice, completionPercentage: number): number;
    formatCostIRR(amount: number): string;
}
//# sourceMappingURL=import-billing.service.d.ts.map