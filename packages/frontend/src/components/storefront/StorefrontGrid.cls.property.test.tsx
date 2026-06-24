/**
 * Property-based test for the StorefrontGrid load-transition CLS invariant.
 *
 * Feature: ui-ux-overhaul, Property 3: Storefront grid skeleton preserves aspect ratio with zero CLS
 *
 * Property: for all N (number of items), the number of skeleton tiles rendered
 * while loading equals the number of loaded tiles equals N, AND both the
 * skeleton tiles and the loaded tiles use the identical `aspect-square`
 * aspect-ratio box inside the identical responsive grid container
 * (`grid grid-cols-2 ... sm:grid-cols-3 ... lg:grid-cols-4`). Because the
 * reserved box and the column layout are identical across the
 * `isLoading: true -> false` transition, no layout shift can occur (CLS === 0).
 *
 * Note on measurement: jsdom has no layout engine, so
 * `Element.getBoundingClientRect()` returns all-zero rects and cannot prove
 * geometric box equality. We therefore assert the *structural* invariants that
 * guarantee zero CLS without a layout engine: equal tile counts, the shared
 * `aspect-square` aspect-ratio class on both skeleton and loaded tiles, and the
 * byte-identical grid container class list across the transition. These are the
 * properties from which zero CLS follows once a real layout engine is applied.
 *
 * Validates: Requirements 4.8, 11.5, 11.7
 */

import { render, cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { StorefrontGrid, type StorefrontGridItem } from './StorefrontGrid';

/**
 * Generates a single storefront grid item with a stable, unique-friendly shape.
 * `id` is supplied by the caller (the index) so a generated set always has
 * unique React keys; the remaining fields are randomized within safe bounds.
 */
const arbGridItemFields = fc.record({
  mediaSrc: fc
    .stringMatching(/^[A-Za-z0-9_-]+$/)
    .filter((s) => s.length > 0 && s.length <= 24)
    .map((slug) => `/${slug}.jpg`),
  mediaAlt: fc.string({ minLength: 1, maxLength: 32 }),
  hasProductTags: fc.boolean(),
  href: fc
    .stringMatching(/^[A-Za-z0-9_-]+$/)
    .filter((s) => s.length > 0 && s.length <= 24)
    .map((slug) => `/post/${slug}`),
});

/**
 * `arbGridItems` — generates a set of N items where N varies in [1, 12]. Each
 * item gets a unique `id` derived from its index so React keys never collide.
 */
const arbGridItems: fc.Arbitrary<StorefrontGridItem[]> = fc
  .array(arbGridItemFields, { minLength: 1, maxLength: 12 })
  .map((fieldsList) =>
    fieldsList.map((fields, index) => ({ id: `item-${index}`, ...fields })),
  );

/** The exact responsive grid container class list used by StorefrontGrid. */
const GRID_CLASS = 'grid grid-cols-2 gap-sm sm:grid-cols-3 sm:gap-md lg:grid-cols-4';

describe('StorefrontGrid — zero CLS across load transition (Property 3)', () => {
  // Feature: ui-ux-overhaul, Property 3: Storefront grid skeleton preserves aspect ratio with zero CLS
  it('skeleton tile count === loaded tile count === N, both aspect-square in the identical grid', () => {
    fc.assert(
      fc.property(arbGridItems, (items) => {
        const n = items.length;

        // --- Loading phase: N skeleton tiles in the responsive grid. ---
        const loading = render(
          <StorefrontGrid items={[]} isLoading skeletonCount={n} />,
        );
        try {
          const loadingGrid = loading.container.querySelector('[aria-busy="true"]');
          expect(loadingGrid).not.toBeNull();

          // The skeleton container uses the exact shared grid class list.
          expect(loadingGrid!.getAttribute('class')).toBe(GRID_CLASS);

          // Exactly N skeleton tiles, each an aspect-square (aspect-ratio) box.
          const skeletons = loadingGrid!.querySelectorAll('.aspect-square');
          expect(skeletons).toHaveLength(n);

          // Capture skeleton geometry. jsdom returns all-zero rects (no layout
          // engine), so geometric equality is asserted structurally below; we
          // still confirm every skeleton carries the aspect-ratio class that
          // reserves the box.
          skeletons.forEach((tile) => {
            expect(tile.classList.contains('aspect-square')).toBe(true);
          });
        } finally {
          cleanup();
        }

        // --- Loaded phase: N tiles in the byte-identical responsive grid. ---
        const loaded = render(
          <StorefrontGrid items={items} isLoading={false} />,
        );
        try {
          // Find the loaded grid container: the element carrying the shared grid
          // class. (It is not aria-busy once loaded.)
          const loadedGrid = loaded.container.querySelector(`.${'grid'}`);
          expect(loadedGrid).not.toBeNull();
          expect(loadedGrid!.getAttribute('class')).toBe(GRID_CLASS);

          // The grid container class is identical to the loading phase, so the
          // column layout cannot shift across the transition.
          expect(loadedGrid!.getAttribute('class')).toBe(
            // same constant used while loading
            GRID_CLASS,
          );

          // Exactly N loaded tiles, each an aspect-square box matching the
          // skeleton's reserved box.
          const tiles = loadedGrid!.querySelectorAll('.aspect-square');
          expect(tiles).toHaveLength(n);

          tiles.forEach((tile) => {
            expect(tile.classList.contains('aspect-square')).toBe(true);
          });

          // The core CLS-zero invariant: identical tile count and identical
          // aspect-ratio box class across the transition => no layout shift.
          expect(tiles.length).toBe(n);
        } finally {
          cleanup();
        }
      }),
      { numRuns: 100 },
    );
  });
});
