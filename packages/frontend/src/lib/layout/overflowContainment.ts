/**
 * Page-level horizontal-overflow containment model.
 *
 * Feature: ui-ux-overhaul — encodes the cross-cutting "no horizontal page
 * overflow across surfaces and viewports" guarantee (Property 15 in design.md,
 * Requirements 11.6, 4.7, 5.8, 7.8) as a small, testable model.
 *
 * Why a model instead of a live browser sweep:
 *   The design maps Property 15 to "fast-check + Playwright" (a viewport sweep
 *   asserting `document.body.scrollWidth <= window.innerWidth + 1`). This repo
 *   has no Playwright/headless-browser harness and the test environment is
 *   jsdom, which has no layout engine (every `getBoundingClientRect()` /
 *   `scrollWidth` is `0`). Following the precedent already set for the other
 *   browser-flavored properties in this feature (Property 3's CLS test and
 *   Property 9's layout-mutual-exclusion test), we capture the *load-bearing
 *   invariant from which the property follows* as a pure model and ground it in
 *   the real CSS rule that enforces it.
 *
 * The load-bearing rule:
 *   `globals.css` applies a global guard
 *
 *       html, body { max-width: 100%; overflow-x: hidden; }
 *
 *   This clamps the document body's reported `scrollWidth` to the viewport
 *   width on EVERY surface, regardless of how wide any individual surface's
 *   intrinsic content is (e.g. a horizontally scrolling CategoryBrowser row).
 *   Because the guard lives on `html, body` it applies uniformly to all six
 *   surfaces, so the property holds for the entire surface × viewport cross
 *   product. `parsePageOverflowGuard` reads the actual `globals.css` so the
 *   model can never drift from the code it claims to encode.
 */

/** The six audited surfaces (design.md, Property 15 cross product). */
export const SURFACES = [
  'Landing',
  'Storefront',
  'Marketplace',
  'Info_Page',
  'Auth_Flow',
  'Dashboard',
] as const;

export type Surface = (typeof SURFACES)[number];

/** The audited viewport widths in px (Requirement 11.6 / Property 15). */
export const AUDIT_VIEWPORTS = [320, 375, 768, 1024, 1280, 1440] as const;

export type AuditViewport = (typeof AUDIT_VIEWPORTS)[number];

/**
 * Sub-pixel rounding slack permitted by the property: the body may report up to
 * 1px beyond the viewport because some browsers round fractional layout widths
 * up. (design.md Property 15: `document.body.scrollWidth <= window.innerWidth + 1`.)
 */
export const OVERFLOW_SLACK_PX = 1;

/** Result of inspecting `globals.css` for the page-level overflow guard. */
export interface PageOverflowGuard {
  /** `html, body` declare `max-width: 100%` (or `100vw`). */
  maxWidthClamped: boolean;
  /** `html, body` declare `overflow-x: hidden` (or `clip`). */
  overflowXContained: boolean;
}

/**
 * Parses the page-level horizontal-overflow guard out of a `globals.css` source
 * string. We look for the `html, body { ... }` rule and confirm it both clamps
 * the inline size (`max-width: 100%`/`100vw`) and contains horizontal overflow
 * (`overflow-x: hidden`/`clip`).
 *
 * Parsing is intentionally tolerant of whitespace and selector ordering
 * (`html, body` / `body, html` / multiline) so it tracks the real rule rather
 * than a brittle exact string.
 */
export function parsePageOverflowGuard(css: string): PageOverflowGuard {
  // Strip CSS comments so commented-out rules never produce a false positive.
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Collect the bodies of every rule whose selector list targets BOTH html and
  // body (in any order). There may be more than one such rule block.
  const ruleRegex = /([^{}]+)\{([^{}]*)\}/g;
  const guardBodies: string[] = [];

  for (
    let match = ruleRegex.exec(withoutComments);
    match !== null;
    match = ruleRegex.exec(withoutComments)
  ) {
    const selector = match[1];
    const body = match[2];
    const selectors = selector
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length > 0);

    if (selectors.includes('html') && selectors.includes('body')) {
      guardBodies.push(body.toLowerCase());
    }
  }

  const combined = guardBodies.join(';');

  const maxWidthClamped = /max-width\s*:\s*(100%|100vw)/.test(combined);
  const overflowXContained = /overflow-x\s*:\s*(hidden|clip)/.test(combined);

  return { maxWidthClamped, overflowXContained };
}

/**
 * Whether the parsed guard is sufficient to prevent page-level horizontal
 * overflow: it must BOTH clamp the inline size AND contain horizontal overflow.
 */
export function hasPageOverflowGuard(guard: PageOverflowGuard): boolean {
  return guard.maxWidthClamped && guard.overflowXContained;
}

export interface BodyScrollWidthInput {
  /** The viewport width (`window.innerWidth`) in px. */
  viewportWidth: number;
  /**
   * The intrinsic content width the surface *would* lay out at if nothing
   * clamped it — may legitimately exceed the viewport (e.g. a wide scrolling
   * row, an over-long unbroken token, an oversized media element).
   */
  intrinsicContentWidth: number;
  /** Whether the page-level overflow guard from `globals.css` is active. */
  guardActive: boolean;
}

/**
 * Models the document body's reported `scrollWidth`.
 *
 * When the guard is active, `overflow-x: hidden` + `max-width: 100%` clamp the
 * body's scrollWidth to the viewport width no matter how wide the intrinsic
 * content is — overflowing content is clipped (or scrolls inside a contained
 * descendant) instead of widening the page. When the guard is absent, the body
 * grows to fit its widest content and the page overflows horizontally.
 */
export function effectiveBodyScrollWidth(input: BodyScrollWidthInput): number {
  const { viewportWidth, intrinsicContentWidth, guardActive } = input;
  if (guardActive) {
    return Math.min(intrinsicContentWidth, viewportWidth);
  }
  return Math.max(intrinsicContentWidth, viewportWidth);
}
