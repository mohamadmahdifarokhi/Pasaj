// Lighthouse CI configuration for the ui-ux-overhaul spec (mobile profile).
//
// Targets only the Landing_Page (`/`) on the mobile preset (simulated 4G) and
// enforces the Req 11.5 Core Web Vitals gates:
//   - Cumulative Layout Shift (CLS) <= 0.1
//   - Largest Contentful Paint (LCP) <= 2.5s
//
// Usage (from the frontend package):
//   npm run build && npm run start &
//   npx lhci autorun --config=lighthouserc.mobile.cjs

const BASE_URL = process.env.LH_BASE_URL || 'http://localhost:3000';

module.exports = {
  ci: {
    collect: {
      url: [`${BASE_URL}/`],
      numberOfRuns: 3, // median-of-3
      settings: {
        preset: 'perf', // mobile + simulated 4G throttling
      },
    },
    assert: {
      assertions: {
        // Req 11.5: Landing mobile Core Web Vitals.
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
      },
    },
    upload: {
      target: 'temporary-public-storage',
    },
  },
};
