import { NextRequest, NextResponse } from 'next/server';

/**
 * Next.js Edge Middleware – Custom Domain Routing
 *
 * Routes incoming requests from custom domains to the correct storefront.
 *
 * How it works:
 *   1. Inspect the incoming Host header
 *   2. If the host is the platform domain (pasaj.ir) or localhost, let it pass
 *   3. Otherwise query the backend to resolve the custom domain → storefront slug
 *   4. Rewrite the request to /[username] with the resolved slug
 *   5. Redirect HTTP → HTTPS for custom domains
 *
 * Requirements: 17.5, 17.6
 */

/** Platform's own domain(s) — requests from these pass through unchanged */
const PLATFORM_DOMAINS = [
  'pasaj.ir',
  'www.pasaj.ir',
  'storefront.pasaj.ir',
  'localhost',
  '127.0.0.1',
];

/** Backend API base URL (environment-specific) */
const API_BASE_URL =
  process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export async function middleware(req: NextRequest): Promise<NextResponse> {
  const host = req.headers.get('host') ?? '';
  const hostname = host.split(':')[0].toLowerCase();

  // ── 1. HTTPS redirect (Requirement 17.6) ──────────────────────────────────
  // In production, if the request comes over HTTP on a custom domain, redirect to HTTPS.
  // This is normally handled at the reverse-proxy level (Nginx), but we add it as
  // a defensive layer here too.
  const proto = req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol.replace(':', '');
  const isCustomDomain = !PLATFORM_DOMAINS.some(
    (d) => hostname === d || hostname.endsWith(`.${d}`),
  );

  if (isCustomDomain && proto === 'http' && process.env.NODE_ENV === 'production') {
    const httpsUrl = req.nextUrl.clone();
    httpsUrl.protocol = 'https';
    return NextResponse.redirect(httpsUrl, 301);
  }

  // ── 2. Pass through platform domains ────────────────────────────────────────
  if (!isCustomDomain) {
    return NextResponse.next();
  }

  // ── 3. Resolve custom domain → storefront slug ────────────────────────────
  try {
    const slug = await resolveCustomDomain(hostname);

    if (!slug) {
      // Domain not registered or not verified — return 404
      return NextResponse.rewrite(new URL('/not-found', req.url));
    }

    // ── 4. Rewrite to the storefront route (Requirement 17.5) ─────────────────
    const url = req.nextUrl.clone();

    // Preserve the path beyond the root (e.g. custom.example.com/products/xyz
    // → /[username]/products/xyz)
    const originalPath = url.pathname;
    const rewrittenPath =
      originalPath === '/' ? `/${slug}` : `/${slug}${originalPath}`;

    url.pathname = rewrittenPath;
    return NextResponse.rewrite(url);
  } catch (error) {
    // On API errors, let the request fall through to avoid outage
    console.error(`[middleware] Failed to resolve custom domain "${hostname}":`, error);
    return NextResponse.next();
  }
}

/**
 * Query the backend to resolve a custom domain to its storefront slug.
 * Returns the slug string, or null if the domain is not registered/verified.
 */
async function resolveCustomDomain(domain: string): Promise<string | null> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/storefronts/custom-domain/resolve?domain=${encodeURIComponent(domain)}`,
      {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        // Edge function: keep timeout short to avoid blocking requests
        signal: AbortSignal.timeout(2000),
      },
    );

    if (!response.ok) return null;

    const data = (await response.json()) as { slug?: string };
    return data.slug ?? null;
  } catch {
    return null;
  }
}

/**
 * Matcher configuration: apply this middleware to all routes EXCEPT
 * Next.js internals and static assets.
 */
export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static  (static files)
     * - _next/image   (image optimization files)
     * - favicon.ico
     * - Public assets
     */
    '/((?!_next/static|_next/image|favicon.ico|assets/).*)',
  ],
};
