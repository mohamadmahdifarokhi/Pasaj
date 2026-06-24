/**
 * Unit tests for floors data module.
 * Requirements: 4.3, 4.4, 6.2
 */

import { describe, it, expect } from 'vitest';

import { FLOORS, getFloorByIndex } from '../floors';

describe('FLOORS data integrity', () => {
  it('has exactly 4 floors', () => {
    expect(FLOORS).toHaveLength(4);
  });

  it('has unique, sequential indexes 0–3', () => {
    const indexes = FLOORS.map(f => f.index);
    expect(indexes).toEqual([0, 1, 2, 3]);
  });

  it('every floor has a non-empty label and sub', () => {
    for (const floor of FLOORS) {
      expect(floor.label.length).toBeGreaterThan(0);
      expect(floor.sub.length).toBeGreaterThan(0);
    }
  });

  it('every floor has worldY >= 0', () => {
    for (const floor of FLOORS) {
      expect(floor.worldY).toBeGreaterThanOrEqual(0);
    }
  });

  it('every floor has at least 1 CTA', () => {
    for (const floor of FLOORS) {
      expect(floor.ctas.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('every CTA has a non-empty href', () => {
    for (const floor of FLOORS) {
      for (const cta of floor.ctas) {
        expect(cta.href.length).toBeGreaterThan(0);
      }
    }
  });

  it('every CTA variant is one of primary | secondary | ghost', () => {
    const valid = new Set(['primary', 'secondary', 'ghost']);
    for (const floor of FLOORS) {
      for (const cta of floor.ctas) {
        expect(valid.has(cta.variant)).toBe(true);
      }
    }
  });

  it('every floor has at least 1 category', () => {
    for (const floor of FLOORS) {
      expect(floor.categories.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('accent colors are valid hex strings', () => {
    const hexRe = /^#[0-9a-fA-F]{3,8}$/;
    for (const floor of FLOORS) {
      expect(hexRe.test(floor.accent)).toBe(true);
    }
  });
});

describe('getFloorByIndex', () => {
  it('returns the correct floor for each valid index', () => {
    for (let i = 0; i < FLOORS.length; i++) {
      expect(getFloorByIndex(i)).toBe(FLOORS[i]);
    }
  });

  it('throws RangeError for a negative index', () => {
    expect(() => getFloorByIndex(-1)).toThrow(RangeError);
  });

  it('throws RangeError for an index beyond the last floor', () => {
    expect(() => getFloorByIndex(FLOORS.length)).toThrow(RangeError);
  });
});
