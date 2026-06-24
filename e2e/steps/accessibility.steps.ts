import { Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { PasajWorld } from '../support/world';
import { analyzeAccessibility, formatViolations } from '../support/axe';

/**
 * Step definitions for the per-surface accessibility audit suite.
 *
 * Implements UI/UX Overhaul task 11.6 — axe-core accessibility audits per
 * surface. Validates Requirements 10.2, 10.4, 10.5, and 10.9. The audit gates
 * on zero WCAG A/AA violations (Design: Testing Strategy → Axe-core a11y
 * audits).
 *
 * Navigation ("I open the {string} page") and authentication ("I am logged in
 * as a regular user") reuse the shared steps in common.steps.ts and
 * dashboard.steps.ts.
 */

Then(
  'the page should have no accessibility violations',
  async function (this: PasajWorld) {
    // Let client-side data fetching and lazy content settle so the audit runs
    // against the fully rendered surface rather than an intermediate skeleton.
    await this.page
      .waitForLoadState('networkidle', { timeout: 15000 })
      .catch(() => {
        /* networkidle may not settle on long-polling pages; audit anyway */
      });

    const violations = await analyzeAccessibility(this.page);

    expect(
      violations.length,
      `Accessibility violations on ${this.page.url()}:\n${formatViolations(violations)}`,
    ).toBe(0);
  },
);
