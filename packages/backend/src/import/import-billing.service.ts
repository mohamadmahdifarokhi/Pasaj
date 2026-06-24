import { Injectable, Logger } from '@nestjs/common';
import { ImportJobDocument } from '../schemas/import-job.schema';

/**
 * Pricing tiers for Instagram bulk import (in IRR per GB).
 * Requirements: 15.2, 15.3
 */
export const IMPORT_PRICING = {
  BASE_RATE_IRR_PER_GB: 650_000,
  PREMIUM_RATE_IRR_PER_GB: 850_000,
  /** Free allowance per import job (50 MB) */
  FREE_ALLOWANCE_BYTES: 50 * 1024 * 1024,
} as const;

/**
 * Billing estimate for an import job.
 */
export interface ImportBillingEstimate {
  /** Estimated data volume to import in bytes */
  estimatedBytes: number;
  /** Estimated data volume in GB */
  estimatedGB: number;
  /** Estimated cost in IRR (base rate) */
  estimatedCostIRR: number;
  /** Maximum possible cost in IRR (premium rate) */
  maxCostIRR: number;
  /** Whether the estimate is within the free allowance */
  isFreeAllowance: boolean;
  /** Pricing details */
  pricingDetails: {
    baseRateIRRPerGB: number;
    premiumRateIRRPerGB: number;
    freeAllowanceGB: number;
  };
}

/**
 * Billing invoice for a completed import job.
 */
export interface ImportBillingInvoice {
  jobId: string;
  userId: string;
  /** Actual data volume imported in bytes */
  actualBytes: number;
  /** Actual data volume in GB */
  actualGB: number;
  /** Total cost in IRR */
  totalCostIRR: number;
  /** Number of items successfully imported */
  itemsImported: number;
  /** Number of items that failed */
  itemsFailed: number;
  /** Invoice creation timestamp */
  createdAt: Date;
  /** Breakdown of charges */
  breakdown: {
    freeAllowanceUsedGB: number;
    billableGB: number;
    rateIRRPerGB: number;
  };
}

/**
 * Import Billing Service
 *
 * Calculates import costs based on data volume.
 * Rates: 650,000 - 850,000 IRR per GB of imported data.
 *
 * Requirements: 15.2, 15.3, 15.6, 15.8
 */
@Injectable()
export class ImportBillingService {
  private readonly logger = new Logger(ImportBillingService.name);

  /**
   * Estimate the cost of an import before it starts.
   * Uses the account's post count and average file sizes to estimate.
   *
   * Requirements: 15.3 (display estimated cost before import)
   *
   * @param estimatedPostCount - Total number of posts to import
   * @param contentTypes - Types of content to import
   * @returns Billing estimate
   */
  estimateImportCost(
    estimatedPostCount: number,
    contentTypes: ('posts' | 'reels' | 'stories')[],
  ): ImportBillingEstimate {
    // Average file sizes per content type (approximate)
    const avgSizesBytes: Record<string, number> = {
      posts: 2 * 1024 * 1024,   // ~2 MB per photo post
      reels: 15 * 1024 * 1024,  // ~15 MB per reel
      stories: 5 * 1024 * 1024, // ~5 MB per story
    };

    const avgBytesPerItem = contentTypes.reduce(
      (sum, type) => sum + (avgSizesBytes[type] || 2 * 1024 * 1024),
      0,
    ) / contentTypes.length;

    const estimatedBytes = estimatedPostCount * avgBytesPerItem;
    const estimatedGB = estimatedBytes / (1024 * 1024 * 1024);
    const freeAllowanceGB = IMPORT_PRICING.FREE_ALLOWANCE_BYTES / (1024 * 1024 * 1024);

    const billableGB = Math.max(0, estimatedGB - freeAllowanceGB);
    const estimatedCostIRR = Math.round(
      billableGB * IMPORT_PRICING.BASE_RATE_IRR_PER_GB,
    );
    const maxCostIRR = Math.round(
      billableGB * IMPORT_PRICING.PREMIUM_RATE_IRR_PER_GB,
    );

    return {
      estimatedBytes,
      estimatedGB: Math.round(estimatedGB * 100) / 100,
      estimatedCostIRR,
      maxCostIRR,
      isFreeAllowance: estimatedBytes <= IMPORT_PRICING.FREE_ALLOWANCE_BYTES,
      pricingDetails: {
        baseRateIRRPerGB: IMPORT_PRICING.BASE_RATE_IRR_PER_GB,
        premiumRateIRRPerGB: IMPORT_PRICING.PREMIUM_RATE_IRR_PER_GB,
        freeAllowanceGB: Math.round(freeAllowanceGB * 100) / 100,
      },
    };
  }

  /**
   * Calculate the actual billing for a completed import job.
   *
   * Requirements: 15.2, 15.6, 15.8
   *
   * @param job - Completed import job document
   * @param actualBytesTransferred - Total bytes downloaded during import
   * @returns Billing invoice
   */
  calculateImportBilling(
    job: ImportJobDocument,
    actualBytesTransferred: number,
  ): ImportBillingInvoice {
    const jobId = (job._id as { toString(): string }).toString();
    const userId = job.userId.toString();

    const actualGB = actualBytesTransferred / (1024 * 1024 * 1024);
    const freeAllowanceGB = IMPORT_PRICING.FREE_ALLOWANCE_BYTES / (1024 * 1024 * 1024);

    const freeAllowanceUsedGB = Math.min(actualGB, freeAllowanceGB);
    const billableGB = Math.max(0, actualGB - freeAllowanceGB);
    const rateIRRPerGB = IMPORT_PRICING.BASE_RATE_IRR_PER_GB;
    const totalCostIRR = Math.round(billableGB * rateIRRPerGB);

    const invoice: ImportBillingInvoice = {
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

    this.logger.log(
      `Import billing for job ${jobId}: ${invoice.actualGB} GB, ` +
        `${invoice.totalCostIRR} IRR (${invoice.itemsImported} items imported)`,
    );

    return invoice;
  }

  /**
   * Calculate a prorated refund for a cancelled import job.
   *
   * Requirements: 15.9 (prorated refund for cancellation)
   *
   * @param originalInvoice - The original billing invoice
   * @param completionPercentage - How much of the job was completed (0-100)
   * @returns Refund amount in IRR
   */
  calculateCancellationRefund(
    originalInvoice: ImportBillingInvoice,
    completionPercentage: number,
  ): number {
    const clampedPct = Math.max(0, Math.min(100, completionPercentage));
    const chargeableFraction = clampedPct / 100;
    const chargeableAmount = Math.round(
      originalInvoice.totalCostIRR * chargeableFraction,
    );
    const refundAmount = originalInvoice.totalCostIRR - chargeableAmount;

    this.logger.log(
      `Cancellation refund for job ${originalInvoice.jobId}: ` +
        `${refundAmount} IRR (${100 - clampedPct}% of ${originalInvoice.totalCostIRR} IRR)`,
    );

    return refundAmount;
  }

  /**
   * Format a cost in IRR with Persian-style thousand separators.
   *
   * @param amount - Amount in IRR
   * @returns Formatted string (e.g., "۶۵۰،۰۰۰ ریال")
   */
  formatCostIRR(amount: number): string {
    return `${amount.toLocaleString('fa-IR')} ریال`;
  }
}
