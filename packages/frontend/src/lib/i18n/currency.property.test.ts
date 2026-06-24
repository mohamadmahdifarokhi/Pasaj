/**
 * Property-based test for the `formatCurrencyIRR` format invariant.
 *
 * Feature: ui-ux-overhaul, Property 13: formatCurrencyIRR format invariant
 *
 * Validates: Requirements 9.6
 */

import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { formatCurrencyIRR, parseCurrencyIRR } from './currency';

/**
 * Non-negative integers spanning a wide range: small single-digit values,
 * exact thousands boundaries, and large multi-group amounts. Constraining to
 * safe integers keeps the generator inside the helper's documented input space
 * (a non-negative integer Toman amount).
 */
const arbNonNegInt = fc.integer({ min: 0, max: Number.MAX_SAFE_INTEGER });

/**
 * Builds the format regex for a given unit suffix.
 *
 * Shape: 1–3 leading Persian digits, then zero or more groups of the Persian
 * thousands separator U+066C (`٬`) followed by exactly 3 Persian digits, then a
 * single space and the unit suffix.
 */
function formatRegexFor(unit: string): RegExp {
  return new RegExp(`^[۰-۹]{1,3}(٬[۰-۹]{3})*\\s${unit}$`);
}

describe('formatCurrencyIRR — format invariant (Property 13)', () => {
  // Feature: ui-ux-overhaul, Property 13: formatCurrencyIRR format invariant
  it('default unit (تومان): output matches the Persian-digit + ٬ + suffix regex and round-trips', () => {
    fc.assert(
      fc.property(arbNonNegInt, (n) => {
        const formatted = formatCurrencyIRR(n);
        expect(formatted).toMatch(formatRegexFor('تومان'));
        expect(parseCurrencyIRR(formatted)).toBe(n);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: ui-ux-overhaul, Property 13: formatCurrencyIRR format invariant
  it("ریال unit: output matches the Persian-digit + ٬ + suffix regex and round-trips", () => {
    fc.assert(
      fc.property(arbNonNegInt, (n) => {
        const formatted = formatCurrencyIRR(n, { unit: 'ریال' });
        expect(formatted).toMatch(formatRegexFor('ریال'));
        expect(parseCurrencyIRR(formatted)).toBe(n);
      }),
      { numRuns: 100 },
    );
  });
});
