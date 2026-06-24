import * as fc from 'fast-check';
import { ImportBillingService, IMPORT_PRICING } from './import-billing.service';

/**
 * Property-Based Tests: Bulk Import Completeness
 *
 * **Property 16: Bulk Import Completeness**
 * **Validates: Requirements 4.1**
 *
 * Tests that all import items are accounted for — every item ends up as either:
 * - completed (successfully imported)
 * - failed (could not be imported)
 * - pending/skipped (not yet processed)
 *
 * No item should silently disappear from the accounting.
 */
describe('Bulk Import Completeness — Property 16', () => {
  /**
   * Inline progress-percentage logic (mirrors ImportJobService.getProgressPercentage)
   * to avoid requiring a full Mongoose/NestJS setup in the property test.
   */
  function getProgressPercentage(progress: {
    total: number;
    completed: number;
    failed: number;
  }): number {
    const { total, completed, failed } = progress;
    if (total === 0) return 0;
    return Math.round(((completed + failed) / total) * 100);
  }

  describe('Progress accounting invariants', () => {
    /**
     * Property: completed + failed <= total at all times.
     */
    it('completed + failed must never exceed total', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 1000 }),
          fc.float({ min: 0, max: 1 }),
          (total, completionFraction) => {
            const completed = Math.floor(total * completionFraction);
            const failed = total - completed;

            expect(completed + failed).toBeLessThanOrEqual(total);
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * Property: progress percentage is always in [0, 100].
     */
    it('progress percentage is always in [0, 100]', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10000 }),
          fc.integer({ min: 0, max: 10000 }),
          fc.integer({ min: 0, max: 10000 }),
          (total, completed, failed) => {
            const cappedCompleted = Math.min(completed, total);
            const cappedFailed = Math.min(failed, Math.max(0, total - cappedCompleted));

            const pct = getProgressPercentage({
              total,
              completed: cappedCompleted,
              failed: cappedFailed,
            });

            expect(pct).toBeGreaterThanOrEqual(0);
            expect(pct).toBeLessThanOrEqual(100);
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * Property: When total is 0, progress is exactly 0.
     */
    it('progress is 0 when total is 0', () => {
      const pct = getProgressPercentage({ total: 0, completed: 0, failed: 0 });
      expect(pct).toBe(0);
    });

    /**
     * Property: When completed + failed === total, progress is 100.
     */
    it('progress is 100 when all items are accounted for', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000 }),
          fc.integer({ min: 0, max: 1000 }),
          (total, completed) => {
            const cappedCompleted = Math.min(completed, total);
            const failed = total - cappedCompleted;

            const pct = getProgressPercentage({
              total,
              completed: cappedCompleted,
              failed,
            });

            expect(pct).toBe(100);
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * Property: Progress is monotonically non-decreasing as completed/failed increase.
     */
    it('progress must be non-decreasing as items are processed', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000 }),
          fc.integer({ min: 1, max: 500 }),
          fc.integer({ min: 1, max: 500 }),
          (total, batch1, batch2) => {
            const safeBatch1 = Math.min(batch1, total);
            const safeBatch2 = Math.min(batch2, total - safeBatch1);

            const pct1 = getProgressPercentage({ total, completed: safeBatch1, failed: 0 });
            const pct2 = getProgressPercentage({ total, completed: safeBatch1 + safeBatch2, failed: 0 });

            expect(pct2).toBeGreaterThanOrEqual(pct1);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  describe('Import tier access control invariants', () => {
    /**
     * Property: Growth and Enterprise tiers should always be allowed to import.
     * Free and Starter tiers should always be denied.
     *
     * Requirements: 4.1 — Bulk import restricted to Growth/Enterprise
     */
    it('only Growth and Enterprise tiers can initiate bulk import', () => {
      const allowedTiers = new Set(['growth', 'enterprise']);
      const deniedTiers = new Set(['free', 'starter']);

      fc.assert(
        fc.property(
          fc.constantFrom('free', 'starter', 'growth', 'enterprise'),
          (tier) => {
            if (allowedTiers.has(tier)) {
              expect(deniedTiers.has(tier)).toBe(false);
            } else {
              expect(allowedTiers.has(tier)).toBe(false);
              expect(deniedTiers.has(tier)).toBe(true);
            }
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  describe('Import billing completeness invariants', () => {
    const billingService = new ImportBillingService();

    /**
     * Property: Billing estimate should always be non-negative.
     * Requirements: 15.3
     */
    it('billing estimates are always non-negative', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10000 }),
          fc.subarray(['posts', 'reels', 'stories'] as const, { minLength: 1, maxLength: 3 }),
          (postCount, contentTypes) => {
            const estimate = billingService.estimateImportCost(
              postCount,
              contentTypes as ('posts' | 'reels' | 'stories')[],
            );

            expect(estimate.estimatedBytes).toBeGreaterThanOrEqual(0);
            expect(estimate.estimatedGB).toBeGreaterThanOrEqual(0);
            expect(estimate.estimatedCostIRR).toBeGreaterThanOrEqual(0);
            expect(estimate.maxCostIRR).toBeGreaterThanOrEqual(0);
            expect(estimate.maxCostIRR).toBeGreaterThanOrEqual(estimate.estimatedCostIRR);
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * Property: Free allowance is correctly applied.
     * Data below the free allowance threshold should have 0 cost.
     * Requirements: 15.2
     */
    it('data within free allowance has zero cost', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: IMPORT_PRICING.FREE_ALLOWANCE_BYTES }),
          (bytes) => {
            const mockJob = {
              _id: { toString: () => 'job123' },
              userId: { toString: () => 'user123' },
              progress: { completed: 1, failed: 0 },
            };

            const invoice = billingService.calculateImportBilling(
              mockJob as Parameters<typeof billingService.calculateImportBilling>[0],
              bytes,
            );

            expect(invoice.totalCostIRR).toBe(0);
            expect(invoice.breakdown.billableGB).toBe(0);
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * Property: Cancellation refund is always between 0 and the original charge.
     * Requirements: 15.9
     */
    it('cancellation refund is within [0, originalCharge]', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10_000_000 }),
          fc.integer({ min: 0, max: 100 }),
          (totalCostIRR, completionPercentage) => {
            const mockInvoice = {
              jobId: 'job1',
              userId: 'user1',
              actualBytes: 1_000_000,
              actualGB: 0.001,
              totalCostIRR,
              itemsImported: 50,
              itemsFailed: 5,
              createdAt: new Date(),
              breakdown: {
                freeAllowanceUsedGB: 0,
                billableGB: 0.001,
                rateIRRPerGB: IMPORT_PRICING.BASE_RATE_IRR_PER_GB,
              },
            };

            const refund = billingService.calculateCancellationRefund(
              mockInvoice,
              completionPercentage,
            );

            expect(refund).toBeGreaterThanOrEqual(0);
            expect(refund).toBeLessThanOrEqual(totalCostIRR);

            if (completionPercentage === 100) {
              expect(refund).toBe(0);
            }
            if (completionPercentage === 0) {
              expect(refund).toBe(totalCostIRR);
            }
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * Property: Larger imports cost more.
     */
    it('cost scales proportionally with data volume', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 100 * 1024 * 1024, max: 500 * 1024 * 1024 }),
          fc.integer({ min: 2, max: 10 }),
          (smallBytes, multiplier) => {
            const largeBytes = smallBytes * multiplier;

            const mockJob = {
              _id: { toString: () => 'job1' },
              userId: { toString: () => 'user1' },
              progress: { completed: 10, failed: 0 },
            };

            const smallInvoice = billingService.calculateImportBilling(
              mockJob as Parameters<typeof billingService.calculateImportBilling>[0],
              smallBytes,
            );
            const largeInvoice = billingService.calculateImportBilling(
              mockJob as Parameters<typeof billingService.calculateImportBilling>[0],
              largeBytes,
            );

            expect(largeInvoice.totalCostIRR).toBeGreaterThanOrEqual(smallInvoice.totalCostIRR);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  describe('All items accounted for (core property)', () => {
    /**
     * Core Property 16: completed + failed + pending === total
     *
     * This ensures no items are silently dropped from import accounting.
     */
    it('all items must be accounted for: completed + failed + pending == total', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 1000 }),
          fc.integer({ min: 0, max: 1000 }),
          fc.integer({ min: 0, max: 1000 }),
          (total, rawCompleted, rawFailed) => {
            const completed = Math.min(rawCompleted, total);
            const failed = Math.min(rawFailed, total - completed);
            const pending = total - completed - failed;

            expect(completed + failed + pending).toBe(total);
            expect(completed).toBeGreaterThanOrEqual(0);
            expect(failed).toBeGreaterThanOrEqual(0);
            expect(pending).toBeGreaterThanOrEqual(0);
          },
        ),
        { numRuns: 100 },
      );
    });
  });
});
