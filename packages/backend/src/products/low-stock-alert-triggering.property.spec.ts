/**
 * Task 17.4 – Property 18: Low Stock Alert Triggering
 *
 * Property: Alerts trigger exactly once when stock falls at or below the threshold,
 * and only once until the stock is replenished above the threshold.
 * Validates: Requirements 5.1
 *
 * Uses fast-check with 100 iterations.
 */

import * as fc from 'fast-check';

// ─── Pure alert-state simulation (no Redis/DB required) ──────────────────────

interface AlertState {
  quantity: number;
  threshold: number;
  alertActive: boolean;
  alertsSent: number;
}

/**
 * Simulate a stock change with low-stock alert logic.
 * Mirrors LowStockAlertService.checkAndAlert.
 */
function applyStockChange(state: AlertState, newQuantity: number): AlertState {
  const isLowStock = newQuantity <= state.threshold && newQuantity >= 0;

  if (isLowStock && !state.alertActive) {
    // Trigger alert
    return {
      ...state,
      quantity: newQuantity,
      alertActive: true,
      alertsSent: state.alertsSent + 1,
    };
  } else if (!isLowStock && state.alertActive) {
    // Clear alert (stock replenished)
    return { ...state, quantity: newQuantity, alertActive: false };
  }

  // No state change for alert
  return { ...state, quantity: newQuantity };
}

// ─── Arbitraries ─────────────────────────────────────────────────────────────

const thresholdArb = fc.integer({ min: 1, max: 50 });
const quantityArb = fc.integer({ min: 0, max: 200 });

/** A sequence of quantities that first drops below threshold, then recovers, repeating N times */
function buildDropRecoverSequence(
  threshold: number,
  cycles: number,
): number[] {
  const seq: number[] = [];
  for (let i = 0; i < cycles; i++) {
    seq.push(0); // drops to 0 (at/below threshold)
    seq.push(threshold + 10); // recovers above threshold
  }
  return seq;
}

// ─── Properties ──────────────────────────────────────────────────────────────

describe('Property 18: Low Stock Alert Triggering', () => {
  /**
   * Property 18a: Alert triggers exactly once when stock first falls at threshold.
   */
  it('alert should trigger exactly once when stock first falls at threshold (100 iterations)', () => {
    fc.assert(
      fc.property(thresholdArb, quantityArb, (threshold, aboveQty) => {
        const highQty = threshold + aboveQty + 1; // guaranteed above threshold
        const lowQty = Math.max(0, threshold - 1); // at or below threshold

        const initial: AlertState = {
          quantity: highQty,
          threshold,
          alertActive: false,
          alertsSent: 0,
        };

        const afterDrop = applyStockChange(initial, lowQty);

        // Exactly one alert should have been triggered
        return afterDrop.alertsSent === 1 && afterDrop.alertActive === true;
      }),
      { numRuns: 100, seed: 1800 },
    );
  });

  /**
   * Property 18b: Second stock decrease (still below threshold) does NOT trigger another alert.
   */
  it('alert should NOT trigger again while stock remains below threshold (100 iterations)', () => {
    fc.assert(
      fc.property(thresholdArb, (threshold) => {
        const initial: AlertState = {
          quantity: threshold + 10,
          threshold,
          alertActive: false,
          alertsSent: 0,
        };

        // First drop: triggers alert
        const state1 = applyStockChange(initial, threshold);
        // Second drop: should NOT trigger another alert
        const state2 = applyStockChange(state1, Math.max(0, threshold - 1));

        return state2.alertsSent === 1; // still exactly 1
      }),
      { numRuns: 100, seed: 1801 },
    );
  });

  /**
   * Property 18c: Alert is cleared when stock rises above threshold.
   */
  it('alert should be cleared when stock rises above threshold (100 iterations)', () => {
    fc.assert(
      fc.property(thresholdArb, (threshold) => {
        const initial: AlertState = {
          quantity: threshold + 5,
          threshold,
          alertActive: false,
          alertsSent: 0,
        };

        const afterDrop = applyStockChange(initial, threshold); // at threshold → alert
        const afterRecovery = applyStockChange(afterDrop, threshold + 1); // above → cleared

        return afterRecovery.alertActive === false;
      }),
      { numRuns: 100, seed: 1802 },
    );
  });

  /**
   * Property 18d: Alert triggers exactly once per drop-recovery cycle.
   * Over N cycles, exactly N alerts are sent.
   */
  it('alert should trigger exactly once per drop-recovery cycle (100 iterations)', () => {
    fc.assert(
      fc.property(
        thresholdArb,
        fc.integer({ min: 1, max: 5 }),
        (threshold, cycles) => {
          const sequence = buildDropRecoverSequence(threshold, cycles);
          let state: AlertState = {
            quantity: threshold + 10,
            threshold,
            alertActive: false,
            alertsSent: 0,
          };

          for (const qty of sequence) {
            state = applyStockChange(state, qty);
          }

          // Each cycle produces exactly 1 alert
          return state.alertsSent === cycles;
        },
      ),
      { numRuns: 100, seed: 1803 },
    );
  });

  /**
   * Property 18e: No alert triggers when stock is always above threshold.
   */
  it('no alert should trigger when stock stays above threshold (100 iterations)', () => {
    fc.assert(
      fc.property(
        thresholdArb,
        fc.array(fc.integer({ min: 0, max: 100 }), { minLength: 1, maxLength: 20 }),
        (threshold, quantities) => {
          const safeQuantities = quantities.map((q) => q + threshold + 1);
          let state: AlertState = {
            quantity: threshold + 100,
            threshold,
            alertActive: false,
            alertsSent: 0,
          };

          for (const qty of safeQuantities) {
            state = applyStockChange(state, qty);
          }

          return state.alertsSent === 0;
        },
      ),
      { numRuns: 100, seed: 1804 },
    );
  });
});
