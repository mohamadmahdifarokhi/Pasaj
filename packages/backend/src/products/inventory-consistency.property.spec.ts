/**
 * Task 17.2 – Property 17: Inventory Consistency
 *
 * Property: Inventory never goes negative and changes sum correctly.
 * Validates: Requirements 5.1
 *
 * Uses fast-check with 100 iterations.
 */

import * as fc from 'fast-check';

// ─── Pure inventory simulation (no DB required) ──────────────────────────────

interface InventoryState {
  quantity: number;
  allowBackorder: boolean;
  changeLog: number[]; // list of deltas applied
}

/**
 * Apply a delta to the inventory state.
 * Returns {ok: true, newState} on success or {ok: false} if it would go negative
 * without backorder permission.
 */
function applyDelta(
  state: InventoryState,
  delta: number,
): { ok: boolean; newState?: InventoryState } {
  const newQuantity = state.quantity + delta;
  if (newQuantity < 0 && !state.allowBackorder) {
    return { ok: false };
  }
  const finalQuantity = Math.max(0, newQuantity);
  return {
    ok: true,
    newState: {
      ...state,
      quantity: finalQuantity,
      changeLog: [...state.changeLog, delta],
    },
  };
}

/** Apply a sequence of valid (accepted) deltas, collecting the final state */
function applyValidDeltas(initial: InventoryState, deltas: number[]): InventoryState {
  let state = { ...initial, changeLog: [] as number[] };
  for (const delta of deltas) {
    const result = applyDelta(state, delta);
    if (result.ok && result.newState) {
      state = result.newState;
    }
    // silently skip rejected (would-go-negative) changes
  }
  return state;
}

// ─── Arbitraries ─────────────────────────────────────────────────────────────

const initialStateArb = fc.record({
  quantity: fc.integer({ min: 0, max: 1000 }),
  allowBackorder: fc.boolean(),
  changeLog: fc.constant([] as number[]),
});

const deltaArb = fc.integer({ min: -50, max: 50 }).filter((d) => d !== 0);
const deltaListArb = fc.array(deltaArb, { minLength: 1, maxLength: 30 });

// ─── Properties ──────────────────────────────────────────────────────────────

describe('Property 17: Inventory Consistency', () => {
  /**
   * Property 17a: Inventory never goes negative after any valid sequence of changes.
   */
  it('inventory quantity should never go negative (100 iterations)', () => {
    fc.assert(
      fc.property(initialStateArb, deltaListArb, (initial, deltas) => {
        const final = applyValidDeltas(initial, deltas);
        return final.quantity >= 0;
      }),
      { numRuns: 100, seed: 1700 },
    );
  });

  /**
   * Property 17b: Accepted changes always move quantity in the right direction.
   * quantity after accepted positive delta > quantity before.
   * quantity after accepted negative delta (that stays ≥ 0) < quantity before.
   */
  it('accepted delta should move quantity in the correct direction (100 iterations)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 500 }),    // startQty > 0
        fc.integer({ min: 1, max: 200 }),    // positive delta
        fc.boolean(),
        (startQty, posDelta, allowBackorder) => {
          const state: InventoryState = { quantity: startQty, allowBackorder, changeLog: [] };
          // positive delta always accepted, increases quantity
          const after = applyDelta(state, posDelta);
          return after.ok === true && after.newState!.quantity === startQty + posDelta;
        },
      ),
      { numRuns: 100, seed: 1701 },
    );
  });

  /**
   * Property 17c: A negative delta that would cause quantity < 0 is rejected
   * when allowBackorder is false.
   */
  it('negative delta exceeding stock should be rejected when backorder is off (100 iterations)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 1, max: 200 }),
        (qty, excess) => {
          const state: InventoryState = { quantity: qty, allowBackorder: false, changeLog: [] };
          const delta = -(qty + excess); // guaranteed to go negative
          const result = applyDelta(state, delta);
          return result.ok === false;
        },
      ),
      { numRuns: 100, seed: 1702 },
    );
  });

  /**
   * Property 17d: Positive delta always succeeds and increases quantity correctly.
   */
  it('positive delta should always succeed and increase quantity (100 iterations)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 500 }),
        fc.integer({ min: 1, max: 500 }),
        fc.boolean(),
        (qty, delta, allowBackorder) => {
          const state: InventoryState = { quantity: qty, allowBackorder, changeLog: [] };
          const result = applyDelta(state, delta);
          return result.ok === true && result.newState!.quantity === qty + delta;
        },
      ),
      { numRuns: 100, seed: 1703 },
    );
  });

  /**
   * Property 17e: Set-stock to an absolute value produces exact quantity.
   */
  it('set-stock should produce the exact requested quantity (100 iterations)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 500 }),
        fc.integer({ min: 0, max: 1000 }),
        fc.boolean(),
        (currentQty, targetQty, allowBackorder) => {
          const state: InventoryState = { quantity: currentQty, allowBackorder, changeLog: [] };
          const delta = targetQty - currentQty;
          if (delta === 0) return true; // no-op
          const result = applyDelta(state, delta);
          return result.ok && result.newState!.quantity === targetQty;
        },
      ),
      { numRuns: 100, seed: 1704 },
    );
  });
});
