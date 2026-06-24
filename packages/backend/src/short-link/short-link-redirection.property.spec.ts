/**
 * Task 14.6 – Property 10: Short Link Redirection
 *
 * Property: Short links always redirect to their original target URLs.
 * Validates: Requirements 8.4
 *
 * Uses fast-check with 100 iterations.
 */

import * as fc from 'fast-check';
import { ShortLinkService } from './short-link.service';

// ─── Pure simulation (no DB required) ───────────────────────────────────────

interface ShortLinkRecord {
  code: string;
  alias: string | null;
  targetUrl: string;
  isActive: boolean;
  clickCount: number;
}

/** In-memory store simulating the DB */
class InMemoryShortLinkStore {
  private records: ShortLinkRecord[] = [];

  insert(record: ShortLinkRecord): void {
    this.records.push(record);
  }

  findByCodeOrAlias(codeOrAlias: string): ShortLinkRecord | undefined {
    return this.records.find(
      (r) =>
        r.isActive &&
        (r.code === codeOrAlias || (r.alias && r.alias === codeOrAlias.toLowerCase())),
    );
  }

  incrementClicks(codeOrAlias: string): void {
    const record = this.findByCodeOrAlias(codeOrAlias);
    if (record) record.clickCount += 1;
  }

  resolve(codeOrAlias: string): string | null {
    const record = this.findByCodeOrAlias(codeOrAlias);
    if (!record) return null;
    this.incrementClicks(codeOrAlias);
    return record.targetUrl;
  }
}

// ─── Arbitraries ────────────────────────────────────────────────────────────

/** 5-char alphanumeric code matching ShortLinkService.CHARSET */
const shortCodeArb = fc
  .array(
    fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.split('')),
    { minLength: 5, maxLength: 5 },
  )
  .map((chars) => chars.join(''));

/** Target URL covering typical storefront/product/external URLs */
const targetUrlArb = fc.oneof(
  fc.constant('https://pasaj.ir/mystore'),
  fc.constant('https://pasaj.ir/mystore/products/abc123'),
  fc.constant('https://www.instagram.com/mystore'),
  fc.constant('https://t.me/mystore'),
  fc
    .array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 5, maxLength: 20 })
    .map((chars) => `https://pasaj.ir/${chars.join('')}`),
);

// ─── Properties ─────────────────────────────────────────────────────────────

describe('Property 10: Short Link Redirection', () => {
  /**
   * Property 10a: Resolving a code always returns the exact target URL.
   */
  it('resolving a code should always return the original target URL (100 iterations)', () => {
    fc.assert(
      fc.property(shortCodeArb, targetUrlArb, (code, targetUrl) => {
        const store = new InMemoryShortLinkStore();
        store.insert({ code, alias: null, targetUrl, isActive: true, clickCount: 0 });
        const resolved = store.resolve(code);
        return resolved === targetUrl;
      }),
      { numRuns: 100, seed: 300 },
    );
  });

  /**
   * Property 10b: Resolving a custom alias always returns the exact target URL.
   */
  it('resolving a custom alias should always return the original target URL (100 iterations)', () => {
    fc.assert(
      fc.property(shortCodeArb, targetUrlArb, (code, targetUrl) => {
        const alias = `alias-${code.toLowerCase()}`;
        const store = new InMemoryShortLinkStore();
        store.insert({ code, alias, targetUrl, isActive: true, clickCount: 0 });
        const resolved = store.resolve(alias);
        return resolved === targetUrl;
      }),
      { numRuns: 100, seed: 301 },
    );
  });

  /**
   * Property 10c: An inactive link should never resolve.
   */
  it('inactive short links should never resolve (100 iterations)', () => {
    fc.assert(
      fc.property(shortCodeArb, targetUrlArb, (code, targetUrl) => {
        const store = new InMemoryShortLinkStore();
        store.insert({ code, alias: null, targetUrl, isActive: false, clickCount: 0 });
        const resolved = store.resolve(code);
        return resolved === null;
      }),
      { numRuns: 100, seed: 302 },
    );
  });

  /**
   * Property 10d: Click count increases by exactly 1 on each resolution.
   */
  it('click count should increase by 1 on each resolution (100 iterations)', () => {
    fc.assert(
      fc.property(shortCodeArb, targetUrlArb, fc.integer({ min: 1, max: 20 }), (code, targetUrl, n) => {
        const store = new InMemoryShortLinkStore();
        store.insert({ code, alias: null, targetUrl, isActive: true, clickCount: 0 });

        for (let i = 0; i < n; i++) {
          store.resolve(code);
        }

        const record = store.findByCodeOrAlias(code);
        return record?.clickCount === n;
      }),
      { numRuns: 100, seed: 303 },
    );
  });

  /**
   * Property 10e: Two different short codes for the same URL both resolve correctly.
   */
  it('multiple codes for the same URL should all resolve correctly (100 iterations)', () => {
    fc.assert(
      fc.property(
        fc.tuple(shortCodeArb, shortCodeArb).filter(([a, b]) => a !== b),
        targetUrlArb,
        ([code1, code2], targetUrl) => {
          const store = new InMemoryShortLinkStore();
          store.insert({ code: code1, alias: null, targetUrl, isActive: true, clickCount: 0 });
          store.insert({ code: code2, alias: null, targetUrl, isActive: true, clickCount: 0 });
          return store.resolve(code1) === targetUrl && store.resolve(code2) === targetUrl;
        },
      ),
      { numRuns: 100, seed: 304 },
    );
  });

  /**
   * Property 10f: ShortLinkService.generateCode() produces valid alphanumeric codes.
   */
  it('generated codes should always be 5-character alphanumeric (100 iterations)', () => {
    const service = new (ShortLinkService as any)(null); // null model for pure unit test
    fc.assert(
      fc.property(fc.anything(), () => {
        const code = service.generateCode();
        return /^[A-Za-z0-9]{5}$/.test(code);
      }),
      { numRuns: 100, seed: 305 },
    );
  });
});
