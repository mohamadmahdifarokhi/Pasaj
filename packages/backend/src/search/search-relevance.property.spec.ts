/**
 * Task 13.5 – Property 8: Search Result Relevance
 *
 * Property: All search results contain at least one query term (after normalization).
 * Validates: Requirements 7.2
 *
 * Uses fast-check with 100 iterations.
 */

import * as fc from 'fast-check';
import {
  normalizePersianForSearch,
  preparePersianTextForIndexing,
  preparePersianSearchQuery,
  tokenizePersianText,
} from './persian-text.utils';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Simulate the search relevance check: does the document match the query? */
function documentContainsQueryTerm(
  documentText: string,
  query: string,
): boolean {
  const normalizedDoc = preparePersianTextForIndexing(documentText);
  const normalizedQuery = preparePersianSearchQuery(query);
  const queryTokens = tokenizePersianText(normalizedQuery).filter(
    (t) => t.length >= 2,
  );

  if (queryTokens.length === 0) {
    // Single-char query – check substring
    return normalizedDoc.includes(normalizedQuery.trim());
  }

  // At least one token must appear in the document
  return queryTokens.some((token) => normalizedDoc.includes(token));
}

/** Build a document that is guaranteed to contain all query terms */
function buildMatchingDocument(query: string, extra: string): string {
  return `${query} ${extra}`;
}

/** Build a document that contains none of the query terms */
function buildNonMatchingDocument(query: string): string {
  // Replace every Persian/Latin character with unrelated content
  // Use a fixed unrelated phrase
  const unrelated = '##NOMATCH## 12345 xyz';
  // Make sure no query token leaks in
  const normalizedQuery = preparePersianSearchQuery(query);
  if (normalizedQuery.length === 0) return unrelated;
  return unrelated;
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/** Persian word fragments */
const persianWordArb = fc.constantFrom(
  'کتاب', 'محصول', 'جستجو', 'آموزش', 'فروشگاه', 'ویدیو',
  'تصویر', 'دسته', 'برچسب', 'قیمت', 'موجودی', 'سفارش',
  'کاربر', 'فروشنده', 'خریدار', 'پرداخت', 'ارسال', 'تخفیف',
);

const persianQueryArb = fc
  .array(persianWordArb, { minLength: 1, maxLength: 3 })
  .map((words) => words.join(' '));

const extraTextArb = fc.constantFrom(
  'اطلاعات بیشتر',
  'جزئیات محصول',
  'توضیحات کامل',
  'نکات مهم',
  'راهنمای خرید',
);

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

describe('Property 8: Search Result Relevance', () => {
  /**
   * Property 8a: A document that contains the query terms is always detected as relevant.
   * This ensures the relevance check has no false negatives.
   */
  it('should detect all matching documents as relevant (100 iterations)', () => {
    fc.assert(
      fc.property(persianQueryArb, extraTextArb, (query, extra) => {
        const document = buildMatchingDocument(query, extra);
        const isRelevant = documentContainsQueryTerm(document, query);
        return isRelevant === true;
      }),
      { numRuns: 100, seed: 42 },
    );
  });

  /**
   * Property 8b: A document that does not contain any query term is never detected as relevant.
   * This ensures the relevance check has no false positives.
   */
  it('should not detect non-matching documents as relevant (100 iterations)', () => {
    fc.assert(
      fc.property(persianQueryArb, (query) => {
        const document = buildNonMatchingDocument(query);
        const isRelevant = documentContainsQueryTerm(document, query);
        return isRelevant === false;
      }),
      { numRuns: 100, seed: 43 },
    );
  });

  /**
   * Property 8c: Normalization is idempotent – applying it twice gives the same result.
   * This ensures consistent indexing and querying.
   */
  it('normalization should be idempotent (100 iterations)', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 0, maxLength: 100 }),
        (text) => {
          const once = normalizePersianForSearch(text);
          const twice = normalizePersianForSearch(once);
          return once === twice;
        },
      ),
      { numRuns: 100, seed: 44 },
    );
  });

  /**
   * Property 8d: Index preparation and query preparation always return the same result.
   * This ensures that what is indexed can always be found by the same query.
   */
  it('index and query normalization should always match (100 iterations)', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 0, maxLength: 200 }),
        (text) => {
          const indexed = preparePersianTextForIndexing(text);
          const queried = preparePersianSearchQuery(text);
          return indexed === queried;
        },
      ),
      { numRuns: 100, seed: 45 },
    );
  });

  /**
   * Property 8e: Arabic/Persian character variants normalize to the same form.
   * Ensures ي→ی and ك→ک so Arabic-keyed documents are found by Persian queries.
   */
  it('Arabic character variants should normalize identically to Persian equivalents (100 iterations)', () => {
    // Generate pairs: word with Arabic chars and same word with Persian chars
    const arabicPersianPairs = fc.constantFrom(
      ['علي', 'علی'],
      ['كتاب', 'کتاب'],
      ['يك', 'یک'],
      ['مصري', 'مصری'],
      ['كار', 'کار'],
    );

    fc.assert(
      fc.property(arabicPersianPairs, ([arabic, persian]) => {
        const normalizedArabic = normalizePersianForSearch(arabic);
        const normalizedPersian = normalizePersianForSearch(persian);
        return normalizedArabic === normalizedPersian;
      }),
      { numRuns: 100, seed: 46 },
    );
  });
});
