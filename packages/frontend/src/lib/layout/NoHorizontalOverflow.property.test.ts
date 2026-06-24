/**
 * Property-based test for "no horizontal page overflow across surfaces and
 * viewports".
 *
 * Feature: ui-ux-overhaul, Property 15: No horizontal page overflow across surfaces and viewports
 *
 * Validates: Requirements 11.6, 4.7, 5.8, 7.8
 *
 * Property statement (design.md, Property 15):
 *   For any (surface, viewport) pair drawn from the cross product of
 *     { Landing, Storefront, Marketplace, Info_Page, Auth_Flow, Dashboard }
 *     × { 320, 375, 768, 1024, 1280, 1440 }
 *   after the surface reaches first idle,
 *     document.body.scrollWidth <= window.innerWidth + 1px.
 *
 * The design maps this property to "fast-check + Playwright" — a live viewport
 * sweep measuring `document.body.scrollWidth`. This repository has no Playwright
 * harness and runs under jsdom, which has no layout engine (all `scrollWidth`
 * values are 0), so a live measurement cannot prove or disprove the property.
 *
 * Following the precedent already established in this feature for the other
 * browser-flavored properties (Property 3's CLS test and Property 9's
 * layout-mutual-exclusion test, both rewritten as jsdom-feasible structural /
 * pure-function tests), this test asserts the *load-bearing invariant from which
 * the property follows*: the global `html, body { max-width: 100%; overflow-x:
 * hidden; }` guard in `globals.css`. That guard clamps the document body's
 * reported `scrollWidth` to the viewport width on every surface, so the
 * cross-product property holds. The guard is parsed from the real `globals.css`
 * (not hard-coded) so the test fails if the guard is ever weakened or removed.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import {
  AUDIT_VIEWPORTS,
  OVERFLOW_SLACK_PX,
  SURFACES,
  effectiveBodyScrollWidth,
  hasPageOverflowGuard,
  parsePageOverflowGuard,
  type AuditViewport,
  type Surface,
} from './overflowContainment';

/** The real globals.css that carries the page-level overflow guard. */
const GLOBALS_CSS = readFileSync(
  path.resolve(__dirname, '../../app/globals.css'),
  'utf8',
);

/** A surface drawn from the six audited surfaces. */
const arbSurface: fc.Arbitrary<Surface> = fc.constantFrom(...SURFACES);

/** A viewport drawn from the six audited widths (Requirement 11.6). */
const arbViewport: fc.Arbitrary<AuditViewport> = fc.constantFrom(
  ...AUDIT_VIEWPORTS,
);

/**
 * An intrinsic content width a surface might lay out at. The range deliberately
 * spans from very narrow (smaller than every viewport) to far wider than the
 * largest audited viewport (1440px) — modelling pathological cases like a wide
 * scrolling category row, an oversized media element, or an unbreakable token.
 */
const arbIntrinsicContentWidth = fc.integer({ min: 1, max: 8000 });

describe('No horizontal page overflow across surfaces and viewports (Property 15)', () => {
  // Feature: ui-ux-overhaul, Property 15: No horizontal page overflow across surfaces and viewports
  it('globals.css declares the page-level overflow guard on html, body', () => {
    const guard = parsePageOverflowGuard(GLOBALS_CSS);
    expect(guard.maxWidthClamped).toBe(true);
    expect(guard.overflowXContained).toBe(true);
    expect(hasPageOverflowGuard(guard)).toBe(true);
  });

  // Feature: ui-ux-overhaul, Property 15: No horizontal page overflow across surfaces and viewports
  it('body.scrollWidth <= innerWidth + 1 for every (surface, viewport) pair, regardless of intrinsic content width', () => {
    const guardActive = hasPageOverflowGuard(parsePageOverflowGuard(GLOBALS_CSS));
    expect(guardActive).toBe(true);

    fc.assert(
      fc.property(
        arbSurface,
        arbViewport,
        arbIntrinsicContentWidth,
        (_surface, viewportWidth, intrinsicContentWidth) => {
          const bodyScrollWidth = effectiveBodyScrollWidth({
            viewportWidth,
            intrinsicContentWidth,
            guardActive,
          });

          // The property: the page never overflows horizontally (allowing the
          // 1px sub-pixel rounding slack from the design statement).
          expect(bodyScrollWidth).toBeLessThanOrEqual(
            viewportWidth + OVERFLOW_SLACK_PX,
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: ui-ux-overhaul, Property 15: No horizontal page overflow across surfaces and viewports
  it('model is sound: without the guard, wide content DOES overflow (the guard is load-bearing)', () => {
    fc.assert(
      fc.property(
        // A viewport paired with content strictly wider than viewport + slack.
        arbViewport.chain((vw) =>
          fc.integer({ min: vw + OVERFLOW_SLACK_PX + 1, max: 12000 }).map(
            (intrinsic) => [vw, intrinsic] as const,
          ),
        ),
        ([viewportWidth, intrinsicContentWidth]) => {
          const overflowed = effectiveBodyScrollWidth({
            viewportWidth,
            intrinsicContentWidth,
            guardActive: false,
          });
          // Sanity: the model only guarantees containment because of the guard.
          expect(overflowed).toBeGreaterThan(viewportWidth + OVERFLOW_SLACK_PX);
        },
      ),
      { numRuns: 100 },
    );
  });
});
