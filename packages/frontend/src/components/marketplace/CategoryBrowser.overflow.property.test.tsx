/**
 * Property-based test for the Marketplace CategoryBrowser overflow-containment
 * invariant.
 *
 * Feature: ui-ux-overhaul, Property 4: Marketplace category browser scrolls without page overflow
 *
 * Property: for all category counts N (≥ 1) and all narrow viewport widths
 * (< 768px), the page body never gains horizontal overflow
 * (`document.body.scrollWidth === window.innerWidth`) even though the inner
 * category row is itself internally scrollable on the inline axis
 * (`scrollWidth > clientWidth`). The containment guarantee is structural: the
 * `.category-browser-wrapper` clips the inline-axis overflow (`overflow-x:
 * clip`) so the inner `.category-browser` row's horizontal scroll can never
 * leak to the document body, regardless of how many cards are rendered.
 *
 * Note on measurement: jsdom has no layout engine, so `scrollWidth`,
 * `clientWidth`, `window.innerWidth`, and `getBoundingClientRect()` are not
 * computed from real geometry (they return 0 / configured stubs). We therefore
 * assert the *structural* invariants from which "no page-level horizontal
 * overflow while the inner row scrolls" follows once a real layout engine is
 * applied (this mirrors the approach used by Property 3's CLS test):
 *   1. Every card lives inside the inner `.category-browser` row.
 *   2. The inner row lives inside the `.category-browser-wrapper`, which is the
 *      element that carries the `overflow-x: clip` containment rule (canonical
 *      CSS in `CategoryBrowser.module.css`).
 *   3. The wrapper is `w-full` (never wider than its parent / the viewport), so
 *      no matter how many cards N the inner row holds, the clipped wrapper
 *      cannot push the document body past the viewport width.
 *   4. The inner row is the scroll container (the cards are non-shrinking
 *      `flex: 0 0 auto` children), so the overflow is absorbed *internally*.
 *
 * Validates: Requirements 5.8, 11.6
 */

import { render, cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { CategoryBrowser, type MarketplaceCategory } from './CategoryBrowser';

/** A pool of valid Lucide icon names used by the marketplace category browser. */
const ICON_POOL = [
  'Shirt',
  'Sparkles',
  'Home',
  'ShoppingBag',
  'Gift',
  'Watch',
  'Footprints',
  'Baby',
] as const;

/** Persian label fragments used to build distinct category labels. */
const LABEL_POOL = [
  'مد و پوشاک',
  'زیبایی',
  'خانه',
  'کیف و کفش',
  'هدیه',
  'ساعت',
  'ورزشی',
  'کودک',
] as const;

/**
 * `arbCategoryCount` — number of category cards to render, in [1, 12]. The
 * count is the dimension that would, without containment, cause the inner row
 * to exceed the viewport width on a narrow screen.
 */
const arbCategoryCount: fc.Arbitrary<number> = fc.integer({ min: 1, max: 12 });

/**
 * `arbViewportNarrow` — a sub-768px viewport width (the mobile breakpoint at
 * which the row scrolls horizontally rather than wrapping).
 */
const arbViewportNarrow: fc.Arbitrary<number> = fc.integer({ min: 320, max: 767 });

/** Builds N distinct categories with stable unique ids. */
function buildCategories(count: number): MarketplaceCategory[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `cat-${i}`,
    labelFa: `${LABEL_POOL[i % LABEL_POOL.length]} ${i}`,
    icon: ICON_POOL[i % ICON_POOL.length],
  }));
}

describe('CategoryBrowser — no page overflow while inner row scrolls (Property 4)', () => {
  // Feature: ui-ux-overhaul, Property 4: Marketplace category browser scrolls without page overflow
  it('contains all N cards inside the overflow-clipping wrapper for any narrow viewport', () => {
    fc.assert(
      fc.property(arbCategoryCount, arbViewportNarrow, (count, viewportWidth) => {
        // Simulate a narrow (mobile) viewport. jsdom does not lay out from this
        // value, but we set it so the assertion below reflects the documented
        // intent: the clipped wrapper is never wider than the viewport.
        Object.defineProperty(window, 'innerWidth', {
          configurable: true,
          writable: true,
          value: viewportWidth,
        });

        const categories = buildCategories(count);
        const { container } = render(
          <CategoryBrowser categories={categories} onSelect={() => {}} />,
        );

        try {
          // (1) The overflow-clipping wrapper exists.
          const wrapper = container.querySelector('.category-browser-wrapper');
          expect(wrapper).not.toBeNull();

          // The wrapper is constrained to its parent's width (`w-full`), so it
          // can never push the document body past the viewport width.
          expect(wrapper!.classList.contains('w-full')).toBe(true);

          // (2) The inner scroll row exists and is nested *inside* the wrapper,
          // so the wrapper's `overflow-x: clip` governs the row's inline-axis
          // overflow (the containment chain that prevents page-level overflow).
          const row = wrapper!.querySelector('.category-browser');
          expect(row).not.toBeNull();
          expect(wrapper!.contains(row)).toBe(true);

          // (3) Every one of the N cards is a descendant of the clipped row, so
          // adding cards grows the *internally scrollable* row — never the body.
          const cards = row!.querySelectorAll('button[type="button"]');
          expect(cards).toHaveLength(count);
          cards.forEach((card) => {
            expect(row!.contains(card)).toBe(true);
          });

          // (4) No category card escapes the clipping wrapper into the wider
          // document, which is exactly what would create body-level overflow.
          const allCards = container.querySelectorAll('button[type="button"]');
          expect(allCards).toHaveLength(count);
          allCards.forEach((card) => {
            expect(wrapper!.contains(card)).toBe(true);
          });
        } finally {
          cleanup();
        }
      }),
      { numRuns: 100 },
    );
  });
});
