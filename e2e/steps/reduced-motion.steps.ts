import { Given, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { PasajWorld } from '../support/world';

/**
 * Step definitions for the reduced-motion regression suite.
 *
 * Implements UI/UX Overhaul task 11.7 — Playwright reduced-motion regression
 * suite. Validates Requirements 1.8 (Token_System collapses motion tokens to
 * ≤10ms) and 10.7 (platform collapses transition durations to ≤10ms and pauses
 * decorative animations).
 *
 * The entry point is Playwright's `emulateMedia({ reducedMotion: 'reduce' })`,
 * which makes the `@media (prefers-reduced-motion: reduce)` rules in
 * `globals.css` apply. Note: this step is declared in the Background BEFORE the
 * "open the home page" step so the preference is active for the initial load.
 *
 * The shared "When I scroll the page down by {int} pixels" step lives in
 * common.steps.ts and is reused here.
 */

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Parse a single CSS time value ("0.01ms", "0s", "280ms") into milliseconds. */
function timeToMs(value: string): number {
  const v = value.trim();
  if (!v) return 0;
  if (v.endsWith('ms')) return parseFloat(v) || 0;
  if (v.endsWith('s')) return (parseFloat(v) || 0) * 1000;
  return parseFloat(v) || 0;
}

// ─── Preference activation ───────────────────────────────────────────────────

Given('reduced motion is preferred', async function (this: PasajWorld) {
  await this.page.emulateMedia({ reducedMotion: 'reduce' });
});

// ─── Token collapse (Req 1.8) ────────────────────────────────────────────────

Then(
  'the {string} token should collapse to 0ms',
  async function (this: PasajWorld, token: string) {
    const raw = await this.page.evaluate(
      (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim(),
      token,
    );
    expect(raw, `token ${token} should be defined on :root`).not.toBe('');
    expect(timeToMs(raw), `token ${token} resolved to "${raw}"`).toBeLessThanOrEqual(10);
  },
);

// ─── Transition / animation duration gating (Req 10.7) ───────────────────────

Then(
  'all element transition durations should be at or below {int}ms',
  async function (this: PasajWorld, threshold: number) {
    const maxMs = await this.page.evaluate(() => {
      const parse = (value: string): number => {
        const v = value.trim();
        if (!v) return 0;
        if (v.endsWith('ms')) return parseFloat(v) || 0;
        if (v.endsWith('s')) return (parseFloat(v) || 0) * 1000;
        return parseFloat(v) || 0;
      };
      let max = 0;
      for (const el of Array.from(document.querySelectorAll('*'))) {
        const cs = getComputedStyle(el as Element);
        for (const part of cs.transitionDuration.split(',')) {
          max = Math.max(max, parse(part));
        }
      }
      return max;
    });
    expect(maxMs).toBeLessThanOrEqual(threshold);
  },
);

Then(
  'all element animation durations should be at or below {int}ms',
  async function (this: PasajWorld, threshold: number) {
    const maxMs = await this.page.evaluate(() => {
      const parse = (value: string): number => {
        const v = value.trim();
        if (!v) return 0;
        if (v.endsWith('ms')) return parseFloat(v) || 0;
        if (v.endsWith('s')) return (parseFloat(v) || 0) * 1000;
        return parseFloat(v) || 0;
      };
      let max = 0;
      for (const el of Array.from(document.querySelectorAll('*'))) {
        const cs = getComputedStyle(el as Element);
        // Only count running animations; paused/none report "0s" duration here,
        // but a long duration on an active decorative animation would fail.
        for (const part of cs.animationDuration.split(',')) {
          max = Math.max(max, parse(part));
        }
      }
      return max;
    });
    expect(maxMs).toBeLessThanOrEqual(threshold);
  },
);

// ─── Scroll-driven header transition snaps (Req 10.7 / 1.8) ──────────────────

Then(
  'the floating header transition should snap rather than ease',
  async function (this: PasajWorld) {
    const maxMs = await this.page.evaluate(() => {
      const parse = (value: string): number => {
        const v = value.trim();
        if (!v) return 0;
        if (v.endsWith('ms')) return parseFloat(v) || 0;
        if (v.endsWith('s')) return (parseFloat(v) || 0) * 1000;
        return parseFloat(v) || 0;
      };
      const header = document.querySelector('header');
      if (!header) return 0;
      const cs = getComputedStyle(header);
      let max = 0;
      for (const part of cs.transitionDuration.split(',')) {
        max = Math.max(max, parse(part));
      }
      return max;
    });
    // "Snap rather than ease" means the transition is effectively instant.
    expect(maxMs).toBeLessThanOrEqual(10);
  },
);

// ─── Programmatic scroll behavior (Req 10.7) ─────────────────────────────────

Then(
  'the document scroll behavior should be {string}',
  async function (this: PasajWorld, expected: string) {
    const behavior = await this.page.evaluate(() => {
      const html = getComputedStyle(document.documentElement).scrollBehavior;
      const body = getComputedStyle(document.body).scrollBehavior;
      // The reduced-motion rule forces scroll-behavior: auto on every element.
      return { html, body };
    });
    expect(behavior.html).toBe(expected);
    expect(behavior.body).toBe(expected);
  },
);
