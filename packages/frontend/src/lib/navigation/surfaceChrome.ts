/**
 * Surface chrome classifier.
 *
 * Feature: ui-ux-overhaul — encodes the App Router route-group strategy
 * ("App Router route-group strategy" + "Mutual exclusion guarantee" in
 * design.md) as a single pure function.
 *
 * The route-group layout files created in task 3.6 make "exactly one of
 * FloatingHeader or DashboardShell renders" a *structural* guarantee — there is
 * no runtime branch that maps a pathname to a chrome choice. This module makes
 * that structural rule explicit and testable: given a pathname, it returns
 * which navigation chrome the App Router would mount.
 *
 * Routing rule (mirrors the route map in design.md and requirements.md):
 *
 *   - Auth routes  → 'none'             (the `(auth)` group renders AuthLayout
 *                                        only — no header chrome. Per design,
 *                                        `/dashboard/verify` uses the AuthLayout
 *                                        shape even though it lives under the
 *                                        `dashboard` segment, so it is treated
 *                                        as an auth route here.)
 *   - Dashboard    → 'dashboard-shell'  (`/dashboard` and `/dashboard/*` except
 *                                        `/dashboard/verify`).
 *   - Public       → 'floating-header'  (everything else: `/`, `/products`,
 *                                        `/[username]`, `/pricing`, `/help`,
 *                                        `/contact`, `/terms`, `/privacy`, …).
 *
 * The three categories are mutually exclusive and exhaustive: every pathname
 * maps to exactly one chrome value.
 */

/** The navigation chrome a surface mounts. */
export type SurfaceChrome = 'floating-header' | 'dashboard-shell' | 'none';

/**
 * Auth routes that render the AuthLayout shell (no header/sidebar chrome).
 *
 * `/dashboard/verify` is intentionally included: per design.md it uses the
 * AuthLayout shape, so it must classify as 'none' and must be checked *before*
 * the generic `/dashboard` prefix rule below.
 */
const AUTH_PATHNAMES: ReadonlySet<string> = new Set([
  '/login',
  '/register',
  '/claim',
  '/dashboard/verify',
]);

/**
 * Normalizes a pathname for classification: strips any query string / hash and
 * removes a trailing slash (except for the root `/`). This keeps the classifier
 * robust to the various pathname shapes that reach a layout.
 */
function normalizePathname(pathname: string): string {
  // Drop query and hash if present.
  let path = pathname.split(/[?#]/, 1)[0];

  if (path.length === 0) {
    return '/';
  }

  // Collapse a trailing slash, but keep the root as '/'.
  if (path.length > 1 && path.endsWith('/')) {
    path = path.replace(/\/+$/, '');
    if (path.length === 0) {
      return '/';
    }
  }

  return path;
}

/** Whether `pathname` is an Auth_Flow route (AuthLayout, no header chrome). */
export function isAuthRoute(pathname: string): boolean {
  return AUTH_PATHNAMES.has(normalizePathname(pathname));
}

/**
 * Whether `pathname` is a Dashboard route that mounts the DashboardShell.
 *
 * This is `/dashboard` or any `/dashboard/...` descendant, EXCEPT the auth
 * routes (currently `/dashboard/verify`), which take the AuthLayout shape.
 */
export function isDashboardRoute(pathname: string): boolean {
  const path = normalizePathname(pathname);

  if (isAuthRoute(path)) {
    return false;
  }

  return path === '/dashboard' || path.startsWith('/dashboard/');
}

/**
 * Whether `pathname` is a Public_Surface route that mounts the FloatingHeader.
 *
 * Public surfaces are every route that is neither an auth route nor a dashboard
 * route.
 */
export function isPublicRoute(pathname: string): boolean {
  return !isAuthRoute(pathname) && !isDashboardRoute(pathname);
}

/**
 * Classifies a pathname to the navigation chrome the App Router mounts for it.
 *
 * Order matters: auth routes are checked first so that `/dashboard/verify`
 * resolves to 'none' rather than being captured by the `/dashboard` prefix.
 */
export function chromeForPathname(pathname: string): SurfaceChrome {
  if (isAuthRoute(pathname)) {
    return 'none';
  }

  if (isDashboardRoute(pathname)) {
    return 'dashboard-shell';
  }

  return 'floating-header';
}
