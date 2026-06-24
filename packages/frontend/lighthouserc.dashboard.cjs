// Lighthouse CI configuration for the ui-ux-overhaul spec (authenticated Dashboard).
//
// Audits the Dashboard overview (`/dashboard`) for an authenticated session
// (Req 11.4: Accessibility >= 95, Best Practices >= 95). Performance/SEO are
// intentionally NOT gated here — the Dashboard is behind auth and not a public
// SEO surface.
//
// The authenticated session is established by scripts/lighthouse-auth.mjs, which
// LHCI runs (via `puppeteerScript`) before each Lighthouse collection so the
// session cookie is present on the page under test.
//
// Test credentials come from CI secrets, never the repo:
//   LH_TEST_EMAIL, LH_TEST_PASSWORD
//
// Usage (from the frontend package):
//   npm run build && npm run start &
//   LH_TEST_EMAIL=... LH_TEST_PASSWORD=... npx lhci autorun --config=lighthouserc.dashboard.cjs

const path = require('node:path');

const BASE_URL = process.env.LH_BASE_URL || 'http://localhost:3000';

module.exports = {
  ci: {
    collect: {
      url: [`${BASE_URL}/dashboard`],
      numberOfRuns: 3, // median-of-3
      // Establish the authenticated session before each run.
      puppeteerScript: path.join(__dirname, 'scripts', 'lighthouse-auth.mjs'),
      puppeteerLaunchOptions: {
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      },
      settings: {
        preset: 'desktop',
        // Reuse the already-authenticated session rather than clearing storage.
        disableStorageReset: true,
      },
    },
    assert: {
      assertions: {
        // Req 11.4: authenticated Dashboard gates.
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['error', { minScore: 0.95 }],
      },
    },
    upload: {
      target: 'temporary-public-storage',
    },
  },
};
