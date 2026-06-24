// Puppeteer auth flow for the authenticated Dashboard Lighthouse run
// (ui-ux-overhaul spec, Req 11.4 / Design: "Dashboard authenticated Lighthouse session").
//
// Lighthouse CI invokes this module (configured as `puppeteerScript` in
// lighthouserc.dashboard.cjs) before collecting metrics for `/dashboard`. It
// drives a real login through the /login form so the resulting session cookie
// is attached to the browser context Lighthouse audits.
//
// Test credentials are read from the environment and live in CI secrets only —
// never commit real credentials to the repo:
//   LH_TEST_EMAIL, LH_TEST_PASSWORD
//   LH_BASE_URL (optional, defaults to http://localhost:3000)
//
// The login form selectors (#email, #password, submit button) match
// src/app/login/page.tsx.

const BASE_URL = process.env.LH_BASE_URL || 'http://localhost:3000';

/**
 * LHCI puppeteerScript entry point.
 *
 * @param {import('puppeteer').Browser} browser  Browser instance from LHCI.
 * @param {{ url: string }} context              The URL Lighthouse will audit.
 */
export default async function authenticate(browser, context) {
  const email = process.env.LH_TEST_EMAIL;
  const password = process.env.LH_TEST_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'lighthouse-auth: LH_TEST_EMAIL and LH_TEST_PASSWORD must be set ' +
        '(provide them via CI secrets) to audit the authenticated /dashboard route.'
    );
  }

  const page = await browser.newPage();
  try {
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2' });

    await page.waitForSelector('#email', { visible: true });
    await page.type('#email', email);
    await page.type('#password', password);

    // Submit the login form and wait for the post-login navigation.
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => {}),
      page.click('button[type="submit"]'),
    ]);

    // Confirm we landed in an authenticated area before Lighthouse proceeds.
    await page.waitForFunction(
      () => !window.location.pathname.startsWith('/login'),
      { timeout: 15000 }
    );
  } finally {
    await page.close();
  }
}
