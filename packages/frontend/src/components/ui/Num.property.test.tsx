/**
 * Property-based test for the `<Num>` digit-alphabet invariant.
 *
 * Feature: ui-ux-overhaul, Property 2: <Num> digit alphabet matches context
 *
 * Validates: Requirements 3.6, 3.7, 7.6
 */

import { render, cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { Num, type NumProps } from './Num';

/**
 * Varied numeric inputs covering the value space `<Num>` is expected to format:
 *  - signed integers (number type), including negatives and zero
 *  - integer strings (exercising the string-normalization path)
 *  - decimals built from an integer part + fractional part
 *  - large multi-group magnitudes (via bigint) to force thousands grouping
 *
 * Every branch produces a canonical numeric string (optional sign, digits,
 * optional `.fraction`) so the input stays inside `<Num>`'s well-formed-number
 * space rather than its non-numeric passthrough path.
 */
const arbNumber: fc.Arbitrary<number | string> = fc.oneof(
  fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }),
  fc.integer({ min: 0, max: 9_999_999 }).map((n) => String(n)),
  fc
    .tuple(fc.integer({ min: -999_999, max: 999_999 }), fc.nat({ max: 999_999 }))
    .map(([intPart, fracPart]) => `${intPart}.${fracPart}`),
  fc.bigInt({ min: -(10n ** 21n), max: 10n ** 21n }).map((b) => b.toString()),
);

const arbContext = fc.constantFrom<NumProps['context']>('prose', 'tabular');

/**
 * Permitted character classes per context. Beyond the numeral alphabet, the
 * formatter may emit the default thousands separator, a decimal point, and a
 * leading minus sign — these are the only non-digit glyphs allowed.
 *
 * - prose  → Persian digits ۰–۹ (U+06F0–U+06F9) + '٬' (U+066C) + '.' + '-'
 * - tabular → Latin digits 0–9 + ',' + '.' + '-'
 */
const PROSE_ALPHABET_RE = /^[\u06F0-\u06F9\u066C.-]*$/;
const TABULAR_ALPHABET_RE = /^[0-9,.-]*$/;

describe('Num — digit alphabet matches context (Property 2)', () => {
  // Feature: ui-ux-overhaul, Property 2: <Num> digit alphabet matches context
  it('renders only the context-appropriate numeral alphabet plus permitted separators/decimal/sign', () => {
    fc.assert(
      fc.property(arbNumber, arbContext, (value, context) => {
        const { container } = render(<Num value={value} context={context} />);
        try {
          const text = container.textContent ?? '';

          if (context === 'prose') {
            // No Latin digits must leak into prose output.
            expect(text).toMatch(PROSE_ALPHABET_RE);
            expect(text).not.toMatch(/[0-9]/);
          } else {
            // No Persian digits must leak into tabular output.
            expect(text).toMatch(TABULAR_ALPHABET_RE);
            expect(text).not.toMatch(/[\u06F0-\u06F9]/);
          }
        } finally {
          cleanup();
        }
      }),
      { numRuns: 100 },
    );
  });
});
