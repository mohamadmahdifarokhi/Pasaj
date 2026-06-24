/**
 * Property-based test for the `<Icon>` accessibility invariant.
 *
 * Feature: ui-ux-overhaul, Property 1: Icon accessibility invariant
 *
 * Validates: Requirements 2.7
 */

import { render, cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { Icon, type IconName } from './Icon';

/**
 * A small, curated set of known-valid `lucide-react` icon names. Using a fixed
 * list (rather than introspecting every module export) keeps the generator
 * inside the valid input space — the `name` prop is typed as a real icon name,
 * and non-component exports are out of scope for this invariant.
 */
const VALID_ICON_NAMES: IconName[] = [
  'Search',
  'ShoppingCart',
  'ChevronRight',
  'ChevronLeft',
  'ArrowLeft',
  'ArrowRight',
  'Inbox',
  'AlertCircle',
  'Store',
  'SearchX',
  'Loader2',
  'ExternalLink',
] as unknown as IconName[];

const arbIconName = fc.constantFrom(...VALID_ICON_NAMES);

/**
 * An aria-label that may be:
 *  - absent (decorative icon)
 *  - empty string (treated as decorative)
 *  - whitespace-only
 *  - a meaningful label of varied length (including Persian text)
 */
const arbAriaLabel = fc.oneof(
  fc.constant(undefined),
  fc.constant(''),
  fc.constant('   '),
  fc.string(),
  fc.string({ minLength: 1, maxLength: 40 }),
  fc.constantFrom('جستجو', 'بعدی', 'قبلی', 'سبد خرید', 'بستن'),
);

const arbSize = fc.constantFrom('xs', 'sm', 'md', 'lg', undefined);
const arbDirectional = fc.boolean();

/** Generator for the full set of `<Icon>` props relevant to the invariant. */
const arbIconProps = fc.record({
  name: arbIconName,
  'aria-label': arbAriaLabel,
  size: arbSize,
  directional: arbDirectional,
});

describe('Icon — accessibility invariant (Property 1)', () => {
  // Feature: ui-ux-overhaul, Property 1: Icon accessibility invariant
  it('every rendered icon has exactly one of aria-hidden="true" OR a non-empty aria-label — never both, never neither', () => {
    fc.assert(
      fc.property(arbIconProps, (props) => {
        const { container } = render(<Icon {...props} />);
        try {
          const svg = container.querySelector('svg');
          // The curated names are all valid icons, so an svg must render.
          expect(svg).not.toBeNull();
          if (svg === null) return;

          const ariaHidden = svg.getAttribute('aria-hidden');
          const ariaLabel = svg.getAttribute('aria-label');

          const isHidden = ariaHidden === 'true';
          const hasNonEmptyLabel =
            typeof ariaLabel === 'string' && ariaLabel.length > 0;

          // Exactly one of the two accessibility states must hold (XOR).
          expect(isHidden !== hasNonEmptyLabel).toBe(true);

          // When labelled it is a meaningful image; when hidden it is not.
          if (hasNonEmptyLabel) {
            expect(svg.getAttribute('role')).toBe('img');
            expect(svg.getAttribute('aria-hidden')).toBeNull();
          } else {
            expect(svg.getAttribute('aria-hidden')).toBe('true');
            expect(svg.getAttribute('role')).not.toBe('img');
          }
        } finally {
          cleanup();
        }
      }),
      { numRuns: 100 },
    );
  });
});
