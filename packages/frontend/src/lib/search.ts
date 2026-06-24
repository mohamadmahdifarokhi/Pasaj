/**
 * Powerful, typo-tolerant, relevance-ranked search for Pasaj content.
 *
 * Designed for Persian (Farsi) first:
 *   • Normalizes Arabic/Persian character variants (ي→ی, ك→ک, ة→ه, ...)
 *   • Folds Persian/Arabic AND English digits to a common form
 *   • Strips diacritics, ZWNJ, punctuation and collapses whitespace
 *   • Multi-field weighting (title/username/products > category/tags > caption)
 *   • Per-term scoring: exact phrase ≫ whole word ≫ prefix ≫ substring ≫ fuzzy
 *   • Fuzzy matching via Levenshtein with length-aware thresholds (typo tolerance)
 *   • Returns results ranked by relevance so the closest / most similar content
 *     surfaces first — even for misspellings or partial queries.
 *
 * Pure functions, no dependencies, safe on the server and client.
 */

// ── text normalization ──────────────────────────────────────────────────────

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Fold a single char's digit variants to an ASCII digit, else return as-is. */
function foldDigit(ch: string): string {
  const p = PERSIAN_DIGITS.indexOf(ch);
  if (p !== -1) return String(p);
  const a = ARABIC_DIGITS.indexOf(ch);
  if (a !== -1) return String(a);
  return ch;
}

/**
 * Normalize arbitrary text into a comparable search form.
 * Lowercased, Persian-folded, digit-folded, diacritic/ZWNJ-stripped,
 * punctuation removed, whitespace collapsed.
 */
export function normalizeForSearch(input: string): string {
  if (!input) return '';
  let s = input.toLowerCase();

  // Fold digits (Persian + Arabic → ASCII)
  s = s.replace(/[۰-۹٠-٩]/g, foldDigit);

  // Normalize Persian/Arabic letter variants
  s = s
    .replace(/[يىئ]/g, 'ی') // Arabic/alt yeh → Persian yeh
    .replace(/ك/g, 'ک') // Arabic kaf → Persian kaf
    .replace(/[أإآا]/g, 'ا') // alef variants → bare alef
    .replace(/[ةۀ]/g, 'ه') // teh marbuta / heh-ye → heh
    .replace(/ؤ/g, 'و')
    .replace(/[\u064B-\u0652]/g, '') // harakat / diacritics
    .replace(/\u0640/g, '') // tatweel
    .replace(/[\u200B-\u200F\u202A-\u202E]/g, ''); // ZWNJ / bidi marks

  // Replace punctuation & symbols with spaces (keep letters/digits/space)
  s = s.replace(/[^\p{L}\p{N}\s]/gu, ' ');

  // Collapse whitespace
  return s.replace(/\s+/g, ' ').trim();
}

/** Split a normalized string into unique non-trivial tokens. */
export function tokenize(input: string): string[] {
  const norm = normalizeForSearch(input);
  if (!norm) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of norm.split(' ')) {
    if (t && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
}

// ── fuzzy distance ────────────────────────────────────────────────────────────

/**
 * Levenshtein edit distance with an early-exit ceiling.
 * Returns a value > maxDistance as soon as it's clearly exceeded.
 */
export function levenshtein(a: string, b: string, maxDistance = Infinity): number {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (al === 0) return bl;
  if (bl === 0) return al;
  if (Math.abs(al - bl) > maxDistance) return maxDistance + 1;

  let prev = new Array<number>(bl + 1);
  let curr = new Array<number>(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;

  for (let i = 1; i <= al; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ai = a.charCodeAt(i - 1);
    for (let j = 1; j <= bl; j++) {
      const cost = ai === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDistance) return maxDistance + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[bl];
}

/** Allowed edit distance for a token of given length (typo tolerance). */
function fuzzyThreshold(len: number): number {
  if (len <= 3) return 0;
  if (len <= 5) return 1;
  if (len <= 8) return 2;
  return 3;
}

// ── search document model ─────────────────────────────────────────────────────

export interface SearchField {
  /** Already-normalized text. */
  norm: string;
  /** Normalized tokens of the field. */
  tokens: string[];
  /** Relative importance of this field. */
  weight: number;
}

export interface SearchDoc<T> {
  item: T;
  fields: SearchField[];
}

function makeField(raw: string, weight: number): SearchField {
  const norm = normalizeForSearch(raw);
  return { norm, tokens: norm ? norm.split(' ') : [], weight };
}

/**
 * Build a search document from an explore/content item.
 * Field weights encode how much each part matters for relevance.
 */
export function buildSearchDoc<T extends {
  title?: string;
  username?: string;
  category?: string;
  caption?: string;
  description?: string;
  tags?: string[];
  products?: Array<{ name?: string }>;
}>(item: T): SearchDoc<T> {
  const productNames = (item.products || []).map((p) => p?.name || '').join(' ');
  const tags = (item.tags || []).join(' ');
  const fields: SearchField[] = [
    makeField(item.title || '', 10),
    makeField(item.username || '', 9),
    makeField(productNames, 8),
    makeField(item.category || '', 5),
    makeField(tags, 4),
    makeField(item.caption || item.description || '', 3),
  ].filter((f) => f.norm.length > 0);
  return { item, fields };
}

// ── scoring ─────────────────────────────────────────────────────────────────

/** Score a single query term against one field. Returns 0 when no match. */
function scoreTermInField(term: string, field: SearchField): number {
  const { norm, tokens } = field;
  if (!norm) return 0;

  // Exact whole-field or contained phrase → strongest signal.
  if (norm === term) return 1.0;

  let best = 0;

  for (const tok of tokens) {
    if (tok === term) {
      best = Math.max(best, 0.9); // exact word
      continue;
    }
    if (tok.startsWith(term)) {
      // prefix: closer in length → higher
      best = Math.max(best, 0.75 + 0.1 * (term.length / tok.length));
      continue;
    }
    if (term.length >= 3 && tok.includes(term)) {
      best = Math.max(best, 0.6);
      continue;
    }
    // Fuzzy (typo tolerance) on the word.
    const thr = fuzzyThreshold(Math.max(term.length, tok.length));
    if (thr > 0) {
      const d = levenshtein(term, tok, thr);
      if (d <= thr) {
        // closer edit distance → higher; scale within [0.35, 0.7]
        best = Math.max(best, 0.7 - (d / (thr + 1)) * 0.35);
      }
    }
  }

  // Substring match across the whole field (covers multi-word spans).
  if (best < 0.6 && term.length >= 3 && norm.includes(term)) {
    best = Math.max(best, 0.55);
  }

  return best;
}

export interface RankedResult<T> {
  item: T;
  score: number;
  /** Fraction of query terms that matched at all (0..1). */
  coverage: number;
}

export interface SearchOptions {
  /**
   * Minimum normalized score to include an item (0..1).
   * Lower = more "similar"/loose results. Default 0.18.
   */
  threshold?: number;
  /** Require this fraction of terms to match for a "strong" result. */
  minCoverage?: number;
}

/**
 * Rank documents against a query. Returns matches sorted by relevance (desc).
 * Multi-term queries reward documents that match more terms (coverage) and
 * across more important fields. Typos and partial words still match (fuzzy).
 */
export function searchRank<T>(
  docs: Array<SearchDoc<T>>,
  query: string,
  opts: SearchOptions = {},
): Array<RankedResult<T>> {
  const terms = tokenize(query);
  if (terms.length === 0) {
    return docs.map((d) => ({ item: d.item, score: 0, coverage: 1 }));
  }
  const threshold = opts.threshold ?? 0.18;

  const totalWeight = (d: SearchDoc<T>) =>
    d.fields.reduce((acc, f) => acc + f.weight, 0) || 1;

  const results: Array<RankedResult<T>> = [];

  for (const doc of docs) {
    let weightedSum = 0;
    let matchedTerms = 0;
    // Whole-query phrase bonus: if the full query appears in the title/strong field.
    const phrase = normalizeForSearch(query);

    for (const term of terms) {
      let termBest = 0;
      for (const field of doc.fields) {
        const s = scoreTermInField(term, field);
        if (s > 0) {
          // weight the term score by field importance
          weightedSum += s * field.weight;
          if (s > termBest) termBest = s;
        }
      }
      if (termBest > 0.3) matchedTerms++;
    }

    if (weightedSum === 0) continue;

    // Normalize by the doc's total field weight and number of terms so longer
    // documents/queries don't dominate purely by size.
    let score = weightedSum / (totalWeight(doc) * terms.length);

    // Coverage bonus — matching more of the query terms is more relevant.
    const coverage = matchedTerms / terms.length;
    score *= 0.5 + 0.5 * coverage;

    // Phrase bonus — the exact multi-word query appearing verbatim is gold.
    if (phrase.length >= 3) {
      for (const field of doc.fields) {
        if (field.norm.includes(phrase)) {
          score += 0.15 * (field.weight / 10);
          break;
        }
      }
    }

    if (score >= threshold) {
      results.push({ item: doc.item, score, coverage });
    }
  }

  results.sort((a, b) => b.score - a.score || b.coverage - a.coverage);
  return results;
}

/**
 * Convenience: build docs on the fly and return ranked items only.
 */
export function searchItems<T extends Parameters<typeof buildSearchDoc>[0]>(
  items: T[],
  query: string,
  opts?: SearchOptions,
): Array<RankedResult<T>> {
  const docs = items.map((it) => buildSearchDoc(it));
  return searchRank(docs, query, opts);
}
