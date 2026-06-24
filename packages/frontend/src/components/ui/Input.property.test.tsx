/**
 * Property-based test for the `<Input>` bidi-scoping invariant.
 *
 * Feature: ui-ux-overhaul, Property 11: <Input> dir prop applied with text-align: start preserved
 *
 * Validates: Requirements 6.7, 9.4
 */

import { render, cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { Input } from './Input';

/**
 * The bidi direction the caller may force on the rendered `<input>`.
 *
 * Covers the three explicit directions the component accepts (`ltr`, `rtl`,
 * `auto`) plus `undefined` — the omitted-prop case — so the invariant is
 * exercised both when a direction is supplied and when it is left to the
 * surrounding document.
 */
const arbDirProp = fc.constantFrom<'ltr' | 'rtl' | 'auto' | undefined>(
  'ltr',
  'rtl',
  'auto',
  undefined,
);

/**
 * Varied non-`dir` props so the invariant is checked across a representative
 * slice of the input's attribute space rather than a single fixed shape.
 */
const arbType = fc.constantFrom('text', 'email', 'url', 'tel', 'search');
const arbValue = fc.string({ maxLength: 32 });
const arbPlaceholder = fc.string({ maxLength: 32 });

describe('Input — dir prop applied with text-align: start preserved (Property 11)', () => {
  // Feature: ui-ux-overhaul, Property 11: <Input> dir prop applied with text-align: start preserved
  it('applies the corresponding dir attribute and always preserves text-align: start', () => {
    fc.assert(
      fc.property(
        arbDirProp,
        arbType,
        arbValue,
        arbPlaceholder,
        (dir, type, value, placeholder) => {
          const { container } = render(
            <Input
              dir={dir}
              type={type}
              defaultValue={value}
              placeholder={placeholder}
            />,
          );
          try {
            const input = container.querySelector('input')!;

            // dir attribute reflects the prop: present with the exact value
            // when supplied, absent when the prop is omitted.
            if (dir === undefined) {
              expect(input.getAttribute('dir')).toBeNull();
            } else {
              expect(input.getAttribute('dir')).toBe(dir);
            }

            // text-align is pinned to `start` regardless of dir.
            expect(input.style.textAlign).toBe('start');
            expect(getComputedStyle(input).textAlign).toBe('start');
          } finally {
            cleanup();
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
