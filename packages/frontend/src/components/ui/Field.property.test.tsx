/**
 * Property-based test for the `<Field>` errored-ARIA-wiring invariant.
 *
 * Feature: ui-ux-overhaul, Property 6: Errored <Field> has correct ARIA wiring
 *
 * Validates: Requirements 6.3, 6.4
 */

import { render, cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { Field } from './Field';

/**
 * A valid, stable `id` for the field. Constrained to characters that are safe
 * to use both as a DOM `id` and inside a space-separated `aria-describedby`
 * token list (no whitespace), and forced non-empty.
 */
const arbId = fc
  .stringMatching(/^[A-Za-z][A-Za-z0-9_-]*$/)
  .filter((value) => value.length > 0 && value.length <= 32);

/** Visible Persian label — any non-empty short string works. */
const arbLabelFa = fc.string({ minLength: 1, maxLength: 32 });

/**
 * Optional help text: sometimes absent (`undefined`), sometimes a non-empty
 * string. An empty help string is treated by the component as "no help", so we
 * only generate non-empty help to keep the present/absent cases unambiguous.
 */
const arbHelpFa = fc.option(fc.string({ minLength: 1, maxLength: 48 }), {
  nil: undefined,
});

/**
 * Optional error text: sometimes absent (`undefined`), sometimes a non-empty
 * string. The component only marks the field invalid for non-empty errors, so
 * the present case always uses a non-empty string.
 */
const arbErrorFa = fc.option(fc.string({ minLength: 1, maxLength: 48 }), {
  nil: undefined,
});

const arbLtrValue = fc.boolean();

interface FieldPropsArb {
  id: string;
  labelFa: string;
  helpFa?: string;
  errorFa?: string;
  ltrValue: boolean;
}

const arbFieldProps: fc.Arbitrary<FieldPropsArb> = fc.record({
  id: arbId,
  labelFa: arbLabelFa,
  helpFa: arbHelpFa,
  errorFa: arbErrorFa,
  ltrValue: arbLtrValue,
});

describe('Field — errored ARIA wiring (Property 6)', () => {
  // Feature: ui-ux-overhaul, Property 6: Errored <Field> has correct ARIA wiring
  it('wires aria-invalid and aria-describedby correctly based on errorFa/helpFa', () => {
    fc.assert(
      fc.property(arbFieldProps, (props) => {
        const { container } = render(
          <Field
            id={props.id}
            labelFa={props.labelFa}
            helpFa={props.helpFa}
            errorFa={props.errorFa}
            ltrValue={props.ltrValue}
          >
            <input type="text" />
          </Field>,
        );
        try {
          const input = container.querySelector<HTMLInputElement>(
            `#${CSS.escape(props.id)}`,
          );
          expect(input).not.toBeNull();

          const helpId = `${props.id}-help`;
          const errorId = `${props.id}-error`;

          const describedBy = input!.getAttribute('aria-describedby');
          const tokens = describedBy ? describedBy.split(' ') : [];

          const hasHelp =
            typeof props.helpFa === 'string' && props.helpFa.length > 0;
          const hasError =
            typeof props.errorFa === 'string' && props.errorFa.length > 0;

          if (hasError) {
            // aria-invalid is set to true when an error is present.
            expect(input!.getAttribute('aria-invalid')).toBe('true');

            // aria-describedby references the error node.
            expect(tokens).toContain(errorId);

            // The referenced error element's text equals errorFa exactly.
            const errorNode = container.querySelector(
              `#${CSS.escape(errorId)}`,
            );
            expect(errorNode).not.toBeNull();
            expect(errorNode!.textContent).toBe(props.errorFa);
          } else {
            // No error: aria-invalid must be absent or false.
            const ariaInvalid = input!.getAttribute('aria-invalid');
            expect(ariaInvalid === null || ariaInvalid === 'false').toBe(true);

            // No error node is referenced.
            expect(tokens).not.toContain(errorId);

            // aria-describedby references only the help node (when present) or
            // is absent entirely (when no help).
            if (hasHelp) {
              expect(tokens).toEqual([helpId]);
            } else {
              expect(describedBy).toBeNull();
            }
          }
        } finally {
          cleanup();
        }
      }),
      { numRuns: 100 },
    );
  });
});
