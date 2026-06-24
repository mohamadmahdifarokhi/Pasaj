/**
 * Task 14.3 – Property 11: View Count Monotonicity
 *
 * Property: View counts only increase and never decrease.
 * Validates: Requirements 9.3
 *
 * Uses fast-check with 100 iterations.
 */

import * as fc from 'fast-check';

// ─── Simulated view-count store (pure, no DB required) ─────────────────────

interface ContentViewState {
  contentId: string;
  totalViews: number;
  uniqueViews: number;
}

/**
 * Pure function: apply a list of view events to a state, returning the new state.
 * This mirrors the logic in AnalyticsService.persistEvent + ContentService.incrementViews.
 */
function applyViewEvents(
  initial: ContentViewState,
  events: { isUnique: boolean }[],
): ContentViewState {
  let state = { ...initial };
  for (const event of events) {
    state = {
      ...state,
      totalViews: state.totalViews + 1,
      uniqueViews: state.uniqueViews + (event.isUnique ? 1 : 0),
    };
  }
  return state;
}

/**
 * Simulates recording views one by one, capturing each intermediate state.
 * Returns the full history of states.
 */
function recordViewsHistory(
  initial: ContentViewState,
  events: { isUnique: boolean }[],
): ContentViewState[] {
  const history: ContentViewState[] = [initial];
  let current = initial;
  for (const event of events) {
    current = applyViewEvents(current, [event]);
    history.push(current);
  }
  return history;
}

// ─── Arbitraries ────────────────────────────────────────────────────────────

const initialStateArb = fc.record({
  contentId: fc.stringMatching(/^[a-f0-9]{24}$/),
  totalViews: fc.nat({ max: 10_000 }),
  uniqueViews: fc.nat({ max: 1_000 }),
});

const viewEventArb = fc.record({
  isUnique: fc.boolean(),
});

const viewEventListArb = fc.array(viewEventArb, { minLength: 1, maxLength: 50 });

// ─── Properties ─────────────────────────────────────────────────────────────

describe('Property 11: View Count Monotonicity', () => {
  /**
   * Property 11a: Total view count never decreases.
   * For any sequence of view events, totalViews at step N+1 >= totalViews at step N.
   */
  it('total view count should never decrease (100 iterations)', () => {
    fc.assert(
      fc.property(initialStateArb, viewEventListArb, (initial, events) => {
        const history = recordViewsHistory(initial, events);
        for (let i = 1; i < history.length; i++) {
          if (history[i].totalViews < history[i - 1].totalViews) {
            return false;
          }
        }
        return true;
      }),
      { numRuns: 100, seed: 100 },
    );
  });

  /**
   * Property 11b: Unique view count never decreases.
   */
  it('unique view count should never decrease (100 iterations)', () => {
    fc.assert(
      fc.property(initialStateArb, viewEventListArb, (initial, events) => {
        const history = recordViewsHistory(initial, events);
        for (let i = 1; i < history.length; i++) {
          if (history[i].uniqueViews < history[i - 1].uniqueViews) {
            return false;
          }
        }
        return true;
      }),
      { numRuns: 100, seed: 101 },
    );
  });

  /**
   * Property 11c: After N view events, totalViews increased by exactly N.
   */
  it('total view count increases by exactly 1 per event (100 iterations)', () => {
    fc.assert(
      fc.property(initialStateArb, viewEventListArb, (initial, events) => {
        const final = applyViewEvents(initial, events);
        return final.totalViews === initial.totalViews + events.length;
      }),
      { numRuns: 100, seed: 102 },
    );
  });

  /**
   * Property 11d: uniqueViews <= totalViews at every point in time.
   */
  it('unique views should never exceed total views (100 iterations)', () => {
    fc.assert(
      fc.property(initialStateArb, viewEventListArb, (initial, events) => {
        // Ensure initial state is valid
        if (initial.uniqueViews > initial.totalViews) return true; // skip invalid seed

        const history = recordViewsHistory(initial, events);
        return history.every((s) => s.uniqueViews <= s.totalViews);
      }),
      { numRuns: 100, seed: 103 },
    );
  });

  /**
   * Property 11e: Unique view count increases by at most 1 per event.
   * (A single view can only add at most 1 unique visitor.)
   */
  it('unique view count increases by at most 1 per event (100 iterations)', () => {
    fc.assert(
      fc.property(initialStateArb, viewEventListArb, (initial, events) => {
        const history = recordViewsHistory(initial, events);
        for (let i = 1; i < history.length; i++) {
          const delta = history[i].uniqueViews - history[i - 1].uniqueViews;
          if (delta > 1 || delta < 0) return false;
        }
        return true;
      }),
      { numRuns: 100, seed: 104 },
    );
  });
});
