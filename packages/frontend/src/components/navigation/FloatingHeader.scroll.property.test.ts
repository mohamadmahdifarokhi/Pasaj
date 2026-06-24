/**
 * Property-based test for the FloatingHeader scroll-state predicate.
 *
 * Feature: ui-ux-overhaul, Property 8: FloatingHeader condensed state matches scroll predicate
 *
 * Validates: Requirements 8.2
 */

import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { computeCondensed } from './FloatingHeader';

/**
 * Upper / lower thresholds of the symmetric 4px hysteresis buffer. Mirrors the
 * private constants inside FloatingHeader (CONDENSE_ABOVE = 24, REVERT_BELOW =
 * 20). Condense engages above 24; revert only below 20; 20..24 is the sticky
 * band where the previous state is preserved.
 */
const CONDENSE_ABOVE = 24;
const REVERT_BELOW = 20;

/**
 * Non-negative scroll offsets spanning the realistic input space. Mixes:
 * - wide-range integers (typical scroll positions),
 * - wide-range floats (sub-pixel scroll on hi-dpi / momentum scrolling),
 * - values densely clustered around the 20/24 thresholds (including the exact
 *   boundary values 19, 20, 21, 24, 25 and fractional neighbours).
 *
 * scrollY is never negative in browsers, so the generator stays >= 0.
 */
const arbScrollY: fc.Arbitrary<number> = fc.oneof(
  fc.integer({ min: 0, max: 100_000 }),
  fc.double({ min: 0, max: 100_000, noNaN: true, noDefaultInfinity: true }),
  // Threshold-focused samples to stress the hysteresis band.
  fc.double({ min: 15, max: 30, noNaN: true, noDefaultInfinity: true }),
  fc.constantFrom(0, 19, 19.9, 20, 20.1, 21, 23.9, 24, 24.1, 25),
);

describe('computeCondensed — scroll predicate (Property 8)', () => {
  // Feature: ui-ux-overhaul, Property 8: FloatingHeader condensed state matches scroll predicate
  it('above the upper threshold (scrollY > 24): always condensed regardless of prev state', () => {
    fc.assert(
      fc.property(
        fc.boolean(),
        arbScrollY.filter((y) => y > CONDENSE_ABOVE),
        (prev, scrollY) => {
          expect(computeCondensed(prev, scrollY)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: ui-ux-overhaul, Property 8: FloatingHeader condensed state matches scroll predicate
  it('below the lower threshold (scrollY < 20): always expanded regardless of prev state', () => {
    fc.assert(
      fc.property(
        fc.boolean(),
        arbScrollY.filter((y) => y < REVERT_BELOW),
        (prev, scrollY) => {
          expect(computeCondensed(prev, scrollY)).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: ui-ux-overhaul, Property 8: FloatingHeader condensed state matches scroll predicate
  it('inside the hysteresis band (20 <= scrollY <= 24): preserves the previous state (sticky)', () => {
    fc.assert(
      fc.property(
        fc.boolean(),
        arbScrollY.filter((y) => y >= REVERT_BELOW && y <= CONDENSE_ABOVE),
        (prev, scrollY) => {
          expect(computeCondensed(prev, scrollY)).toBe(prev);
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: ui-ux-overhaul, Property 8: FloatingHeader condensed state matches scroll predicate
  it('monotonic sequence: condensed iff the last threshold crossing was above 24', () => {
    fc.assert(
      fc.property(
        fc.boolean(),
        fc.array(arbScrollY, { minLength: 1, maxLength: 50 }),
        (initial, sequence) => {
          // Fold the predicate over the sequence, threading prev state.
          let state = initial;
          for (const scrollY of sequence) {
            state = computeCondensed(state, scrollY);

            // Invariant after every step: the result is consistent with the
            // hysteresis rule relative to the value just consumed.
            if (scrollY > CONDENSE_ABOVE) {
              expect(state).toBe(true);
            } else if (scrollY < REVERT_BELOW) {
              expect(state).toBe(false);
            }
            // Within the band the state is sticky; no absolute assertion.
          }

          // Reference re-computation: replay the same fold independently and
          // confirm the predicate is deterministic (same inputs → same output).
          let replay = initial;
          for (const scrollY of sequence) {
            replay = computeCondensed(replay, scrollY);
          }
          expect(state).toBe(replay);
        },
      ),
      { numRuns: 100 },
    );
  });
});
