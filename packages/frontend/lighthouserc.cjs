// Lighthouse CI configuration for the ui-ux-overhaul spec (desktop profile).
//
// Enforces the Requirement 11 performance gates against a production build
// (`next build` + `next start`) using the desktop profile and a median-of-3
// run strategy to dampen network/CPU jitter.
//
// Audited Key_Pages and public surfaces (Req 11.1–11.4):
//   /                  Landing_Page          (Perf, A11y, BP, SEO)
//   /[username]        representative shop    (Perf, A11y, BP, SEO)  -> seeded LH_TEST_SHOP
//   /products          Marketplace            (Perf, A11y, BP, SEO)
//   /pricing           public info page       (A11y, BP, SEO)
//   /login             auth flow              (A11y, BP, SEO)
//   /register          auth flow              (A11y, BP, SEO)
//   /dashboard         authenticated overview (A11y, BP) -> see lighthouserc.dashboard.cjs
//
// The authenticated /dashboard run lives in its own config because it needs a
// Puppeteer login step (scripts/lighthouse-auth.mjs) to attach a session cookie.
//
// Usage (from the frontend package):
//   npm run build && npm run start &        # serve the production build
//   npx lhci autorun --config=lighthouserc.cjs
//
// Mobile-only Landing CLS/LCP gates (Req 11.5) live in lighthouserc.mobile.cjs.

const BASE_URL = process.env.LH_BASE_URL || 'http://localhost:3000';

// A deterministic, seeded representative storefront username (Req 11.2).
// Override per-environment via LH_TEST_SHOP; defaults to the seeded `test-shop`.
const TEST_SHOP = process.env.LH_TEST_SHOP || 'test-shop';

module.exports = {
  ci: {
    collect: {
      url: [
        `${BASE_URL}/`,
        `${BASE_URL}/${TEST_SHOP}`, // seeded representative storefront (/[username])
        `${BASE_URL}/products`,
        `${BASE_URL}/pricing`,
        `${BASE_URL}/login`,
        `${BASE_URL}/register`,
      ],
      numberOfRuns: 3, // median-of-3
      settings: {
        preset: 'desktop',
      },
    },
    assert: {
      assertions: {
        // Req 11.1–11.3: public commerce/info surfaces.
        'categories:performance': ['error', { minScore: 0.85 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['error', { minScore: 0.95 }],
        'categories:seo': ['error', { minScore: 0.95 }],
      },
    },
    upload: {
      target: 'temporary-public-storage',
    },
  },
};
