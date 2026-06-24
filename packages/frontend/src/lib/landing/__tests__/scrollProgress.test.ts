/**
 * Unit + property-based tests for progressToFloor.
 * Requirements: 1.3
 */

import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { progressToFloor } from '../scrollProgress';

const FLOOR_COUNT = 4;

// ─── table tests ──────────────────────────────────────────────────────────────

describe('progressToFloor — basic mapping', () => {
  it('returns 0 for progress=0', () => {
    expect(progressToFloor(0, FLOOR_COUNT)).toBe(0);
  });

  it('returns last floor for progress=1', () => {
    expect(progressToFloor(1, FLOOR_COUNT)).toBe(FLOOR_COUNT - 1);
  });

  it('returns correct floor at each mid-segment', () => {
    // Mid-points of each floor segment
    expect(progressToFloor(0.125, FLOOR_COUNT)).toBe(0);
    expect(progressToFloor(0.375, FLOOR_COUNT)).toBe(1);
    expect(progressToFloor(0.625, FLOOR_COUNT)).toBe(2);
    expect(progressToFloor(0.875, FLOOR_COUNT)).toBe(3);
  });

  it('clamps negative progress to floor 0', () => {
    expect(progressToFloor(-0.5, FLOOR_COUNT)).toBe(0);
  });

  it('clamps progress > 1 to last floor', () => {
    expect(progressToFloor(1.5, FLOOR_COUNT)).toBe(FLOOR_COUNT - 1);
  });

  it('handles floorCount=1 gracefully', () => {
    expect(progressToFloor(0.5, 1)).toBe(0);
    expect(progressToFloor(1, 1)).toBe(0);
  });
});

// ─── hysteresis ───────────────────────────────────────────────────────────────

describe('progressToFloor — hysteresis', () => {
  it('stays on current floor when progress is within deadband on upper boundary', () => {
    // At the boundary between floor 0 and 1: progress = 0.25 + tiny
    // With currentFloor=0 and deadband=0.05, must cross 0.25 + 0.05*0.25 = 0.2625
    expect(progressToFloor(0.26, FLOOR_COUNT, 0, 0.05)).toBe(0);
  });

  it('advances to next floor once progress clears upper hysteresis boundary', () => {
    // 0.25 + 0.05 * 0.25 = 0.2625 — just past the boundary
    expect(progressToFloor(0.263, FLOOR_COUNT, 0, 0.05)).toBe(1);
  });

  it('stays on current floor when progress is within deadband on lower boundary', () => {
    // Boundary between floor 1 and 0 is 0.25; hysteresis is 0.25 - 0.05*0.25 = 0.2375
    expect(progressToFloor(0.24, FLOOR_COUNT, 1, 0.05)).toBe(1);
  });

  it('drops to previous floor once progress falls below lower hysteresis boundary', () => {
    expect(progressToFloor(0.235, FLOOR_COUNT, 1, 0.05)).toBe(0);
  });

  it('oscillation within deadband does not change floor', () => {
    // Oscillate around the 0/1 boundary (0.25) within ±0.01 (less than deadband 0.05*0.25)
    const values = [0.24, 0.26, 0.25, 0.24, 0.26];
    let floor = 0;
    const results: number[] = [];
    for (const p of values) {
      floor = progressToFloor(p, FLOOR_COUNT, floor, 0.05);
      results.push(floor);
    }
    // Should stay stable at floor 0 throughout (none cross the 0.2625 threshold)
    expect(new Set(results).size).toBe(1);
    expect(results[0]).toBe(0);
  });
});

// ─── property-based tests ─────────────────────────────────────────────────────

describe('progressToFloor — PBT', () => {
  it('result is always bounded in [0, floorCount-1]', () => {
    fc.assert(
      fc.property(
        fc.float({ min: -1, max: 2 }),
        fc.integer({ min: 1, max: 10 }),
        (progress, floorCount) => {
          const result = progressToFloor(progress, floorCount);
          return result >= 0 && result <= floorCount - 1;
        },
      ),
    );
  });

  it('result is monotonically non-decreasing over ascending progress', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 8 }),
        (floorCount) => {
          const steps = 200;
          let prev = progressToFloor(0, floorCount);
          for (let i = 1; i <= steps; i++) {
            const p = i / steps;
            const cur = progressToFloor(p, floorCount);
            if (cur < prev) return false;
            prev = cur;
          }
          return true;
        },
      ),
    );
  });

  it('hysteresis: oscillation of ≤0.04 around any boundary keeps floor stable', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: FLOOR_COUNT - 1 }),
        fc.float({ min: 0, max: 0.04 }),
        (startFloor, noise) => {
          const boundary = (startFloor + 1) / FLOOR_COUNT; // upper boundary of startFloor
          if (boundary > 1) return true; // last floor has no upper boundary to test

          // Oscillate noise amount around boundary
          const oscillations = [
            boundary - noise,
            boundary + noise,
            boundary - noise,
            boundary + noise,
          ];

          let floor = startFloor;
          const results: number[] = [];
          for (const p of oscillations) {
            floor = progressToFloor(p, FLOOR_COUNT, floor, 0.05);
            results.push(floor);
          }
          // All results must be the same (no switch for noise < deadband=0.05*segWidth)
          return results.every(r => r === results[0]);
        },
      ),
    );
  });
});
