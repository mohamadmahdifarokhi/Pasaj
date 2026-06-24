import AxeBuilder from '@axe-core/playwright';
import type { Page } from 'playwright';
import type { Result } from 'axe-core';

/**
 * Shared axe-core audit helper for the accessibility suite.
 *
 * Implements UI/UX Overhaul task 11.6 — axe-core accessibility audits per
 * surface. Validates Requirements 10.2 (logical Tab order / interactive
 * reachability), 10.4 (text + UI contrast), 10.5 (image alt text), and 10.9
 * (state not conveyed by color alone). The CI gate is zero violations on every
 * Public_Surface and Dashboard route (Design: Testing Strategy → Axe-core a11y
 * audits).
 *
 * We scope the rule set to the WCAG 2.0/2.1 A and AA success criteria — the
 * conformance target the Requirement 10 acceptance criteria map onto — using
 * axe's tag filter so experimental/best-practice noise does not gate CI.
 */
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] as const;

/** Run an axe audit against the current page, scoped to the WCAG A/AA rule set. */
export async function analyzeAccessibility(page: Page): Promise<Result[]> {
  const results = await new AxeBuilder({ page })
    .withTags([...WCAG_TAGS])
    .analyze();
  return results.violations;
}

/** Build a human-readable summary of axe violations for failure messages. */
export function formatViolations(violations: Result[]): string {
  if (violations.length === 0) return 'no violations';
  return violations
    .map((v) => {
      const nodes = v.nodes
        .slice(0, 5)
        .map((n) => `      - ${n.target.join(' ')}`)
        .join('\n');
      const more =
        v.nodes.length > 5 ? `\n      …and ${v.nodes.length - 5} more node(s)` : '';
      return `  [${v.impact ?? 'n/a'}] ${v.id}: ${v.help}\n${nodes}${more}\n      ${v.helpUrl}`;
    })
    .join('\n');
}
