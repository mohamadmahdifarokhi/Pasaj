/**
 * Property-based test for layout mutual exclusion.
 *
 * Feature: ui-ux-overhaul, Property 9: Layout mutual exclusion (FloatingHeader vs DashboardShell)
 *
 * Validates: Requirements 8.1, 8.5, 8.6
 *
 * The route-group layouts (task 3.6) make "exactly one of FloatingHeader or
 * DashboardShell renders" a structural guarantee. `chromeForPathname` encodes
 * that structural rule as a pure function; this test asserts the rule across a
 * wide pathname space:
 *   - Public_Surfaces      → 'floating-header'
 *   - Dashboard routes     → 'dashboard-shell'
 *   - Auth routes          → 'none'  (incl. /dashboard/verify)
 *   - and the three category predicates never overlap, so every pathname maps
 *     to exactly one classification.
 */

import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import {
  chromeForPathname,
  isAuthRoute,
  isDashboardRoute,
  isPublicRoute,
  type SurfaceChrome,
} from './surfaceChrome';

/** A URL-safe single path segment (e.g. a username, slug, or info-page name). */
const arbSegment = fc
  .stringMatching(/^[a-z0-9][a-z0-9_-]{0,19}$/)
  .filter((s) => s.length > 0);

/** Auth routes — the fixed AuthLayout pathnames, including /dashboard/verify. */
const arbAuthPathname = fc.constantFrom(
  '/login',
  '/register',
  '/claim',
  '/dashboard/verify',
);

/**
 * Dashboard pathnames: `/dashboard` itself plus nested `/dashboard/...` paths.
 * `verify` is excluded so these are genuinely dashboard-shell routes (a
 * `/dashboard/verify` path is covered by the auth generator instead).
 */
const arbDashboardPathname = fc.oneof(
  fc.constant('/dashboard'),
  fc
    .array(arbSegment, { minLength: 1, maxLength: 3 })
    .filter((segs) => segs[0] !== 'verify')
    .map((segs) => `/dashboard/${segs.join('/')}`),
);

/**
 * Public pathnames: the root, known info/commerce pages, dynamic
 * `/[username]`-style single segments, and varied nested public paths. Excludes
 * anything under `/dashboard` and the auth pathnames so the category stays pure.
 */
const arbPublicPathname = fc.oneof(
  fc.constant('/'),
  fc.constantFrom(
    '/products',
    '/pricing',
    '/help',
    '/contact',
    '/terms',
    '/privacy',
    '/cookies',
    '/status',
    '/support',
    '/content-policy',
  ),
  // Dynamic single-segment routes like /[username].
  arbSegment
    .filter((s) => s !== 'dashboard' && s !== 'login' && s !== 'register' && s !== 'claim')
    .map((s) => `/${s}`),
  // Nested public paths (e.g. /shop/handle/products).
  fc
    .array(arbSegment, { minLength: 2, maxLength: 3 })
    .filter((segs) => segs[0] !== 'dashboard')
    .map((segs) => `/${segs.join('/')}`),
);

/** Any pathname across all three categories. */
const arbPathname = fc.oneof(
  arbPublicPathname,
  arbDashboardPathname,
  arbAuthPathname,
);

const ALL_CHROME: readonly SurfaceChrome[] = [
  'floating-header',
  'dashboard-shell',
  'none',
];

describe('chromeForPathname — layout mutual exclusion (Property 9)', () => {
  // Feature: ui-ux-overhaul, Property 9: Layout mutual exclusion (FloatingHeader vs DashboardShell)
  it('Public surfaces render FloatingHeader', () => {
    fc.assert(
      fc.property(arbPublicPathname, (pathname) => {
        expect(chromeForPathname(pathname)).toBe('floating-header');
      }),
      { numRuns: 100 },
    );
  });

  // Feature: ui-ux-overhaul, Property 9: Layout mutual exclusion (FloatingHeader vs DashboardShell)
  it('Dashboard routes (except verify) render DashboardShell', () => {
    fc.assert(
      fc.property(arbDashboardPathname, (pathname) => {
        expect(chromeForPathname(pathname)).toBe('dashboard-shell');
      }),
      { numRuns: 100 },
    );
  });

  // Feature: ui-ux-overhaul, Property 9: Layout mutual exclusion (FloatingHeader vs DashboardShell)
  it('Auth routes (incl. /dashboard/verify) render neither chrome', () => {
    fc.assert(
      fc.property(arbAuthPathname, (pathname) => {
        expect(chromeForPathname(pathname)).toBe('none');
      }),
      { numRuns: 100 },
    );
  });

  // Feature: ui-ux-overhaul, Property 9: Layout mutual exclusion (FloatingHeader vs DashboardShell)
  it('every pathname maps to exactly one classification (mutual exclusion)', () => {
    fc.assert(
      fc.property(arbPathname, (pathname) => {
        const chrome = chromeForPathname(pathname);

        // The result is always one of the three known chrome values.
        expect(ALL_CHROME).toContain(chrome);

        // The three category predicates partition the space: exactly one holds.
        const matches = [
          isPublicRoute(pathname),
          isDashboardRoute(pathname),
          isAuthRoute(pathname),
        ].filter(Boolean);
        expect(matches).toHaveLength(1);

        // The classifier agrees with whichever predicate matched.
        const expected: SurfaceChrome = isAuthRoute(pathname)
          ? 'none'
          : isDashboardRoute(pathname)
            ? 'dashboard-shell'
            : 'floating-header';
        expect(chrome).toBe(expected);
      }),
      { numRuns: 100 },
    );
  });
});
