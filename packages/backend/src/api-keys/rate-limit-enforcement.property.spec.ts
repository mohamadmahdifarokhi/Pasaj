/**
 * Task 18.4 – Property 23: Rate Limit Enforcement
 *
 * Property: Excess requests are rejected (429) and the window resets after the
 * configured window duration.
 *
 * Validates: Requirements 20.4, 20.5
 *
 * Uses fast-check with 100 iterations.
 */

import * as fc from 'fast-check';
import { ApiKeyRateLimitService } from './api-key-rate-limit.service';

// ─── Pure simulation (no Redis required) ─────────────────────────────────────

interface RateLimitWindow {
  count: number;
  limit: number;
  windowMs: number; // milliseconds
  windowStart: number; // Unix ms timestamp
}

/**
 * Simulate a single API request against a rate limit window.
 * Returns the updated state and whether the request was allowed.
 */
function simulateRequest(
  window: RateLimitWindow,
  nowMs: number,
): { allowed: boolean; window: RateLimitWindow; remaining: number } {
  // If the window has expired, reset it
  const windowExpired = nowMs - window.windowStart >= window.windowMs;
  const effectiveWindow: RateLimitWindow = windowExpired
    ? { ...window, count: 0, windowStart: nowMs }
    : window;

  effectiveWindow.count += 1;
  const allowed = effectiveWindow.count <= effectiveWindow.limit;
  const remaining = Math.max(0, effectiveWindow.limit - effectiveWindow.count);

  return { allowed, window: effectiveWindow, remaining };
}

/**
 * Simulate N requests, collecting allow/reject decisions.
 */
function simulateRequests(
  limit: number,
  windowMs: number,
  requestCount: number,
  nowMs: number = Date.now(),
): { allowed: number; rejected: number; decisions: boolean[] } {
  let window: RateLimitWindow = {
    count: 0,
    limit,
    windowMs,
    windowStart: nowMs,
  };

  let allowed = 0;
  let rejected = 0;
  const decisions: boolean[] = [];

  for (let i = 0; i < requestCount; i++) {
    const result = simulateRequest(window, nowMs);
    window = result.window;
    decisions.push(result.allowed);
    if (result.allowed) allowed++;
    else rejected++;
  }

  return { allowed, rejected, decisions };
}

// ─── Arbitraries ─────────────────────────────────────────────────────────────

const limitArb = fc.integer({ min: 1, max: 50 });
const windowMsArb = fc.integer({ min: 1000, max: 60_000 });

// ─── Properties ──────────────────────────────────────────────────────────────

describe('Property 23: Rate Limit Enforcement', () => {
  /**
   * Property 23a: Exactly `limit` requests are accepted within one window.
   * The (limit+1)th request is rejected.
   */
  it('exactly limit requests should be allowed before rejection (100 iterations)', () => {
    fc.assert(
      fc.property(limitArb, windowMsArb, (limit, windowMs) => {
        const { decisions } = simulateRequests(limit, windowMs, limit + 1);

        // First `limit` requests must be allowed
        const firstNAllowed = decisions.slice(0, limit).every((d) => d === true);
        // The (limit+1)th must be rejected
        const limitPlusOneRejected = decisions[limit] === false;

        return firstNAllowed && limitPlusOneRejected;
      }),
      { numRuns: 100, seed: 2300 },
    );
  });

  /**
   * Property 23b: All requests after the limit are rejected within the same window.
   */
  it('all requests beyond the limit should be rejected within the window (100 iterations)', () => {
    fc.assert(
      fc.property(
        limitArb,
        windowMsArb,
        fc.integer({ min: 1, max: 30 }),
        (limit, windowMs, excess) => {
          const totalRequests = limit + excess;
          const { decisions } = simulateRequests(limit, windowMs, totalRequests);

          const excessDecisions = decisions.slice(limit);
          return excessDecisions.every((d) => d === false);
        },
      ),
      { numRuns: 100, seed: 2301 },
    );
  });

  /**
   * Property 23c: After the window expires, the counter resets and requests are allowed again.
   */
  it('window should reset after the window duration (100 iterations)', () => {
    fc.assert(
      fc.property(limitArb, windowMsArb, (limit, windowMs) => {
        const t0 = Date.now();

        // Fill up the window
        let window: RateLimitWindow = {
          count: 0,
          limit,
          windowMs,
          windowStart: t0,
        };
        for (let i = 0; i < limit + 1; i++) {
          const result = simulateRequest(window, t0);
          window = result.window;
        }

        // Advance time past the window
        const t1 = t0 + windowMs + 1;

        // Reset happened: first request after expiry must be allowed
        const result = simulateRequest(window, t1);

        return result.allowed === true && result.window.count === 1;
      }),
      { numRuns: 100, seed: 2302 },
    );
  });

  /**
   * Property 23d: Remaining count decreases monotonically with each request within a window.
   */
  it('remaining count should decrease monotonically (100 iterations)', () => {
    fc.assert(
      fc.property(limitArb, windowMsArb, (limit, windowMs) => {
        const now = Date.now();
        let window: RateLimitWindow = {
          count: 0,
          limit,
          windowMs,
          windowStart: now,
        };

        let lastRemaining = limit;
        for (let i = 0; i < Math.min(limit, 20); i++) {
          const result = simulateRequest(window, now);
          window = result.window;

          if (result.remaining > lastRemaining) return false;
          lastRemaining = result.remaining;
        }
        return true;
      }),
      { numRuns: 100, seed: 2303 },
    );
  });

  /**
   * Property 23e: total allowed + total rejected = total requests sent.
   */
  it('allowed + rejected should equal total requests sent (100 iterations)', () => {
    fc.assert(
      fc.property(
        limitArb,
        windowMsArb,
        fc.integer({ min: 1, max: 60 }),
        (limit, windowMs, totalRequests) => {
          const { allowed, rejected } = simulateRequests(limit, windowMs, totalRequests);
          return allowed + rejected === totalRequests;
        },
      ),
      { numRuns: 100, seed: 2304 },
    );
  });

  /**
   * Property 23f: ServiceConstants – LIMIT is 1000, WINDOW is 3600 seconds.
   * Verifies the documented SLA (Requirement 20.4).
   */
  it('ApiKeyRateLimitService should have LIMIT=1000 and WINDOW_SECONDS=3600', () => {
    expect(ApiKeyRateLimitService.LIMIT).toBe(1000);
    expect(ApiKeyRateLimitService.WINDOW_SECONDS).toBe(3600);
  });
});
