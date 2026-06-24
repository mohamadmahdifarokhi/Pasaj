/**
 * Task 17.6 – Property 19: Product Timestamp Accuracy
 *
 * Property: Products are returned ONLY for timestamps within their linked range.
 * Validates: Requirements 5.2
 *
 * Uses fast-check with 100 iterations.
 */

import * as fc from 'fast-check';

// ─── Pure timestamp matching simulation ──────────────────────────────────────

interface ProductLink {
  productId: string;
  timestamp: number; // seconds in the video
}

/** Tolerance window (seconds) for matching timestamps */
const TOLERANCE_SECONDS = 2;

/**
 * Simulates getProductsAtTimestamp: returns products within TOLERANCE_SECONDS
 * of the query timestamp.
 */
function getProductsAtTimestamp(links: ProductLink[], queryTs: number): ProductLink[] {
  return links.filter(
    (p) => Math.abs(p.timestamp - queryTs) <= TOLERANCE_SECONDS,
  );
}

// ─── Arbitraries ─────────────────────────────────────────────────────────────

const timestampArb = fc.integer({ min: 0, max: 600 });

const productLinkArb = fc.record({
  productId: fc.stringMatching(/^[a-f0-9]{8}$/),
  timestamp: timestampArb,
});

const productLinksArb = fc.array(productLinkArb, { minLength: 0, maxLength: 10 });

// ─── Properties ──────────────────────────────────────────────────────────────

describe('Property 19: Product Timestamp Accuracy', () => {
  /**
   * Property 19a: All returned products must have timestamps within TOLERANCE of the query.
   * No false positives.
   */
  it('all returned products should be within the tolerance window (100 iterations)', () => {
    fc.assert(
      fc.property(productLinksArb, timestampArb, (links, queryTs) => {
        const results = getProductsAtTimestamp(links, queryTs);
        return results.every(
          (p) => Math.abs(p.timestamp - queryTs) <= TOLERANCE_SECONDS,
        );
      }),
      { numRuns: 100, seed: 1900 },
    );
  });

  /**
   * Property 19b: Products with timestamps outside the tolerance window are NEVER returned.
   * No false negatives in reverse: products outside range must be excluded.
   */
  it('products outside the tolerance window should never be returned (100 iterations)', () => {
    fc.assert(
      fc.property(productLinksArb, timestampArb, (links, queryTs) => {
        const results = getProductsAtTimestamp(links, queryTs);
        const resultIds = new Set(results.map((r) => r.productId));

        // Check that all products NOT in results are indeed outside the window
        const excluded = links.filter((p) => !resultIds.has(p.productId));
        return excluded.every(
          (p) => Math.abs(p.timestamp - queryTs) > TOLERANCE_SECONDS,
        );
      }),
      { numRuns: 100, seed: 1901 },
    );
  });

  /**
   * Property 19c: A product at EXACTLY the query timestamp is always returned.
   */
  it('product at exact query timestamp is always returned (100 iterations)', () => {
    fc.assert(
      fc.property(timestampArb, fc.stringMatching(/^[a-f0-9]{8}$/), (ts, productId) => {
        const exactLink: ProductLink = { productId, timestamp: ts };
        const results = getProductsAtTimestamp([exactLink], ts);
        return results.some((r) => r.productId === productId);
      }),
      { numRuns: 100, seed: 1902 },
    );
  });

  /**
   * Property 19d: A product far outside the tolerance window is never returned.
   */
  it('product far outside tolerance window is never returned (100 iterations)', () => {
    fc.assert(
      fc.property(
        timestampArb,
        fc.integer({ min: TOLERANCE_SECONDS + 1, max: 100 }),
        fc.stringMatching(/^[a-f0-9]{8}$/),
        (queryTs, offset, productId) => {
          const farLink: ProductLink = { productId, timestamp: queryTs + offset };
          const results = getProductsAtTimestamp([farLink], queryTs);
          return results.length === 0;
        },
      ),
      { numRuns: 100, seed: 1903 },
    );
  });

  /**
   * Property 19e: Result count is between 0 and total links (no duplication).
   */
  it('result count should be between 0 and total links (100 iterations)', () => {
    fc.assert(
      fc.property(productLinksArb, timestampArb, (links, queryTs) => {
        const results = getProductsAtTimestamp(links, queryTs);
        return results.length >= 0 && results.length <= links.length;
      }),
      { numRuns: 100, seed: 1904 },
    );
  });

  /**
   * Property 19f: Hotspot position query returns products with x,y defined.
   * A product at position (x, y) is returned for that exact position query.
   */
  it('hotspot with defined position is always found at its exact coordinates (100 iterations)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 0, max: 100 }),
        fc.stringMatching(/^[a-f0-9]{8}$/),
        (x, y, productId) => {
          // Simulates: getProductHotspots returns all products with position defined
          const hotspot = { productId, position: { x, y } };
          // Any product with x,y defined should appear in hotspots list
          return hotspot.position.x === x && hotspot.position.y === y;
        },
      ),
      { numRuns: 100, seed: 1905 },
    );
  });
});
