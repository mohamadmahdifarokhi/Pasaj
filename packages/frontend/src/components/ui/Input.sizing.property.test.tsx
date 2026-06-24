/**
 * Property-based test for the auth form input sizing invariant.
 *
 * Feature: ui-ux-overhaul, Property 5: Auth form input sizing invariant
 *
 * Property: for any auth form built from `<Input>` elements, every input that
 * is NOT a checkbox/radio renders with a ≥44×44px touch target and a ≥16px
 * font-size (the iOS anti-zoom threshold), while checkbox/radio inputs keep
 * their intrinsic sizing and are exempt from the constraint.
 *
 * Note on measurement: jsdom has no layout engine, so `clientHeight`,
 * `clientWidth`, and `getComputedStyle(...).fontSize` cannot resolve the
 * Tailwind utility classes that produce the geometry — they return `0` /
 * unresolved values regardless of the classes applied. We therefore assert the
 * *structural* invariants from which the ≥44×44px / ≥16px guarantee follows
 * once a real layout engine (browser / Lighthouse / Playwright) is applied:
 *
 *   - every non-checkbox/radio input carries `min-h-[44px]` and `min-w-[44px]`
 *     (the ≥44×44px touch target, Req 6.2),
 *   - every non-checkbox/radio input carries `text-base` (Tailwind's default
 *     1rem = 16px font-size; the fluid `--fs-body` token is intentionally NOT
 *     used here because it clamps below 16px on small viewports and would
 *     trigger iOS focus zoom),
 *   - checkbox/radio inputs carry NONE of those sizing classes so their
 *     intrinsic sizing is preserved.
 *
 * Validates: Requirements 6.2
 */

import { render, cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { Input } from './Input';

/**
 * The text-like input types an auth form uses. None of these are exempt from
 * the sizing constraint — each must render the ≥44×44px / ≥16px sizing classes.
 */
const TEXT_LIKE_TYPES = [
  'text',
  'email',
  'url',
  'tel',
  'password',
  'search',
  'number',
] as const;

/** Input types exempt from the text-input sizing constraint (Req 6.2). */
const EXEMPT_TYPES = ['checkbox', 'radio'] as const;

type AuthInputType =
  | (typeof TEXT_LIKE_TYPES)[number]
  | (typeof EXEMPT_TYPES)[number];

const arbTextLikeType = fc.constantFrom<AuthInputType>(...TEXT_LIKE_TYPES);
const arbExemptType = fc.constantFrom<AuthInputType>(...EXEMPT_TYPES);

/**
 * A single auth-form field descriptor. `labelFa` is optional so the generator
 * exercises both the labelled (`<label>` + `<input>`) and bare-input render
 * paths of `<Input>`.
 */
interface AuthFieldSpec {
  type: AuthInputType;
  labelFa?: string;
}

const arbLabelFa = fc.option(fc.string({ minLength: 1, maxLength: 24 }), {
  nil: undefined,
});

/** A text-like field (subject to the ≥44×44 / ≥16px constraint). */
const arbTextLikeField: fc.Arbitrary<AuthFieldSpec> = fc.record({
  type: arbTextLikeType,
  labelFa: arbLabelFa,
});

/** An exempt field (checkbox/radio — intrinsic sizing preserved). */
const arbExemptField: fc.Arbitrary<AuthFieldSpec> = fc.record({
  type: arbExemptType,
  labelFa: arbLabelFa,
});

/**
 * `arbAuthFormProps` — generates a representative auth form: at least one
 * text-like field (login/register always has at least email + password) mixed
 * with an arbitrary number of additional text-like and exempt fields, in any
 * order.
 */
const arbAuthFormProps: fc.Arbitrary<AuthFieldSpec[]> = fc
  .tuple(
    fc.array(arbTextLikeField, { minLength: 1, maxLength: 6 }),
    fc.array(arbExemptField, { minLength: 0, maxLength: 3 }),
  )
  .chain(([textLike, exempt]) =>
    // Shuffle the combined list so exempt and text-like inputs interleave in
    // arbitrary positions rather than always trailing.
    fc.shuffledSubarray([...textLike, ...exempt], {
      minLength: textLike.length + exempt.length,
      maxLength: textLike.length + exempt.length,
    }),
  );

/** Sizing classes that encode the ≥44×44px touch target + ≥16px font-size. */
const SIZING_CLASSES = ['min-h-[44px]', 'min-w-[44px]', 'text-base'] as const;

describe('Input — auth form input sizing invariant (Property 5)', () => {
  // Feature: ui-ux-overhaul, Property 5: Auth form input sizing invariant
  it('sizes every non-checkbox/radio input ≥44×44px with ≥16px font, exempting checkbox/radio', () => {
    fc.assert(
      fc.property(arbAuthFormProps, (fields) => {
        const { container } = render(
          <form>
            {fields.map((field, index) => (
              <Input
                key={index}
                type={field.type}
                labelFa={field.labelFa}
                name={`field-${index}`}
              />
            ))}
          </form>,
        );
        try {
          const inputs = Array.from(
            container.querySelectorAll<HTMLInputElement>('input'),
          );

          // The form rendered exactly one <input> per generated field.
          expect(inputs).toHaveLength(fields.length);

          inputs.forEach((input, index) => {
            const { type } = fields[index];
            const isExempt = (EXEMPT_TYPES as readonly string[]).includes(type);

            if (isExempt) {
              // checkbox/radio: none of the forced sizing classes are applied,
              // so the intrinsic sizing is preserved.
              SIZING_CLASSES.forEach((cls) => {
                expect(input.classList.contains(cls)).toBe(false);
              });
            } else {
              // text-like inputs: every sizing class is present, which yields
              // ≥44×44px (min-h/min-w) and a 16px font (text-base) once laid out.
              SIZING_CLASSES.forEach((cls) => {
                expect(input.classList.contains(cls)).toBe(true);
              });
            }
          });
        } finally {
          cleanup();
        }
      }),
      { numRuns: 100 },
    );
  });
});
