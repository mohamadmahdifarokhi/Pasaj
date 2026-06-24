"use strict";
var ImportBillingService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportBillingService = exports.IMPORT_PRICING = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
exports.IMPORT_PRICING = {
    BASE_RATE_IRR_PER_GB: 650_000,
    PREMIUM_RATE_IRR_PER_GB: 850_000,
    FREE_ALLOWANCE_BYTES: 50 * 1024 * 1024,
};
let ImportBillingService = ImportBillingService_1 = class ImportBillingService {
    logger = new common_1.Logger(ImportBillingService_1.name);
    estimateImportCost(estimatedPostCount, contentTypes) {
        const avgSizesBytes = {
            posts: 2 * 1024 * 1024,
            reels: 15 * 1024 * 1024,
            stories: 5 * 1024 * 1024,
        };
        const avgBytesPerItem = contentTypes.reduce((sum, type) => sum + (avgSizesBytes[type] || 2 * 1024 * 1024), 0) / contentTypes.length;
        const estimatedBytes = estimatedPostCount * avgBytesPerItem;
        const estimatedGB = estimatedBytes / (1024 * 1024 * 1024);
        const freeAllowanceGB = exports.IMPORT_PRICING.FREE_ALLOWANCE_BYTES / (1024 * 1024 * 1024);
        const billableGB = Math.max(0, estimatedGB - freeAllowanceGB);
        const estimatedCostIRR = Math.round(billableGB * exports.IMPORT_PRICING.BASE_RATE_IRR_PER_GB);
        const maxCostIRR = Math.round(billableGB * exports.IMPORT_PRICING.PREMIUM_RATE_IRR_PER_GB);
        return {
            estimatedBytes,
            estimatedGB: Math.round(estimatedGB * 100) / 100,
            estimatedCostIRR,
            maxCostIRR,
            isFreeAllowance: estimatedBytes <= exports.IMPORT_PRICING.FREE_ALLOWANCE_BYTES,
            pricingDetails: {
                baseRateIRRPerGB: exports.IMPORT_PRICING.BASE_RATE_IRR_PER_GB,
                premiumRateIRRPerGB: exports.IMPORT_PRICING.PREMIUM_RATE_IRR_PER_GB,
                freeAllowanceGB: Math.round(freeAllowanceGB * 100) / 100,
            },
        };
    }
    calculateImportBilling(job, actualBytesTransferred) {
        const jobId = job._id.toString();
        const userId = job.userId.toString();
        const actualGB = actualBytesTransferred / (1024 * 1024 * 1024);
        const freeAllowanceGB = exports.IMPORT_PRICING.FREE_ALLOWANCE_BYTES / (1024 * 1024 * 1024);
        const freeAllowanceUsedGB = Math.min(actualGB, freeAllowanceGB);
        const billableGB = Math.max(0, actualGB - freeAllowanceGB);
        const rateIRRPerGB = exports.IMPORT_PRICING.BASE_RATE_IRR_PER_GB;
        const totalCostIRR = Math.round(billableGB * rateIRRPerGB);
        const invoice = {
            jobId,
            userId,
            actualBytes: actualBytesTransferred,
            actualGB: Math.round(actualGB * 1000) / 1000,
            totalCostIRR,
            itemsImported: job.progress.completed,
            itemsFailed: job.progress.failed,
            createdAt: new Date(),
            breakdown: {
                freeAllowanceUsedGB: Math.round(freeAllowanceUsedGB * 1000) / 1000,
                billableGB: Math.round(billableGB * 1000) / 1000,
                rateIRRPerGB,
            },
        };
        this.logger.log(`Import billing for job ${jobId}: ${invoice.actualGB} GB, ` +
            `${invoice.totalCostIRR} IRR (${invoice.itemsImported} items imported)`);
        return invoice;
    }
    calculateCancellationRefund(originalInvoice, completionPercentage) {
        const clampedPct = Math.max(0, Math.min(100, completionPercentage));
        const chargeableFraction = clampedPct / 100;
        const chargeableAmount = Math.round(originalInvoice.totalCostIRR * chargeableFraction);
        const refundAmount = originalInvoice.totalCostIRR - chargeableAmount;
        this.logger.log(`Cancellation refund for job ${originalInvoice.jobId}: ` +
            `${refundAmount} IRR (${100 - clampedPct}% of ${originalInvoice.totalCostIRR} IRR)`);
        return refundAmount;
    }
    formatCostIRR(amount) {
        return `${amount.toLocaleString('fa-IR')} ریال`;
    }
};
exports.ImportBillingService = ImportBillingService;
exports.ImportBillingService = ImportBillingService = ImportBillingService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)()
], ImportBillingService);
//# sourceMappingURL=import-billing.service.js.map