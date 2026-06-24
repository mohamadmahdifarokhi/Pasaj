/**
 * Property-based test for keyboard/click activation parity on the canonical
 * interactive primitives (`<Button>` and `<LinkCard>` button-mode).
 *
 * Feature: ui-ux-overhaul, Property 14: Keyboard activation matches click activation
 *
 * Validates: Requirements 10.3
 */

import { fireEvent, render, cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { Button } from './Button';
import { LinkCard } from './LinkCard';

/** The three activation modalities a role="button" element must treat alike. */
type Modality = 'click' | 'enter' | 'space';

/**
 * A single activation event in a rapid sequential sequence. Each carries the
 * modality used to activate plus a JSON-serializable payload that the handler
 * records, so we can assert keyboard and click activations pass identical
 * arguments.
 */
interface Activation {
  modality: Modality;
  payload: number;
}

/** Any of the three equivalent activation modalities. */
const arbModality: fc.Arbitrary<Modality> = fc.constantFrom(
  'click',
  'enter',
  'space',
);

/** A small integer payload recorded by the handler for argument comparison. */
const arbPayload = fc.integer({ min: 0, max: 1_000 });

/**
 * `arbHandlerArgs` — a non-empty sequence of activations. Each element pairs a
 * modality with the argument payload the handler should observe on that
 * activation. The sequence models rapid sequential activations of the same
 * element.
 */
const arbHandlerArgs: fc.Arbitrary<Activation[]> = fc.array(
  fc.record({ modality: arbModality, payload: arbPayload }),
  { minLength: 1, maxLength: 20 },
);

/**
 * Dispatches one activation against `element` for the given modality. Enter and
 * Space are dispatched as `keyDown` events, which both primitives normalize to
 * a single synthesized `click()` for role="button" semantics.
 */
function activate(element: HTMLElement, modality: Modality): void {
  switch (modality) {
    case 'click':
      fireEvent.click(element);
      break;
    case 'enter':
      fireEvent.keyDown(element, { key: 'Enter' });
      break;
    case 'space':
      fireEvent.keyDown(element, { key: ' ' });
      break;
  }
}

describe('Activation parity (Property 14)', () => {
  // Feature: ui-ux-overhaul, Property 14: Keyboard activation matches click activation
  it('Button: click, Enter, and Space each produce exactly one handler call with identical args', () => {
    fc.assert(
      fc.property(arbHandlerArgs, (activations) => {
        // The reference model: one handler call per activation, in order,
        // each recording its own payload — independent of modality.
        const recordedPayloads: number[] = [];

        const { getByRole } = render(
          <Button
            onClick={(event) => {
              // Pull the payload from the element's data attribute so the value
              // observed is exactly what the click target carried, proving the
              // synthesized keyboard click and the mouse click are equivalent.
              const value = Number(
                event.currentTarget.getAttribute('data-payload'),
              );
              recordedPayloads.push(value);
            }}
          >
            فعال‌سازی
          </Button>,
        );

        const button = getByRole('button');

        const expectedPayloads: number[] = [];
        try {
          for (const { modality, payload } of activations) {
            button.setAttribute('data-payload', String(payload));
            expectedPayloads.push(payload);
            activate(button, modality);
          }

          // Count parity: exactly one handler call per activation.
          expect(recordedPayloads).toHaveLength(activations.length);
          // Argument parity: recorded args match, regardless of modality mix.
          expect(recordedPayloads).toEqual(expectedPayloads);
        } finally {
          cleanup();
        }
      }),
      { numRuns: 100 },
    );
  });

  // Feature: ui-ux-overhaul, Property 14: Keyboard activation matches click activation
  it('LinkCard button-mode: click, Enter, and Space each produce exactly one handler call with identical args', () => {
    fc.assert(
      fc.property(arbHandlerArgs, (activations) => {
        const recordedPayloads: number[] = [];

        const { getByRole } = render(
          <LinkCard
            onClick={(event) => {
              const value = Number(
                event.currentTarget.getAttribute('data-payload'),
              );
              recordedPayloads.push(value);
            }}
          >
            کارت
          </LinkCard>,
        );

        const card = getByRole('button');

        const expectedPayloads: number[] = [];
        try {
          for (const { modality, payload } of activations) {
            card.setAttribute('data-payload', String(payload));
            expectedPayloads.push(payload);
            activate(card, modality);
          }

          expect(recordedPayloads).toHaveLength(activations.length);
          expect(recordedPayloads).toEqual(expectedPayloads);
        } finally {
          cleanup();
        }
      }),
      { numRuns: 100 },
    );
  });
});
