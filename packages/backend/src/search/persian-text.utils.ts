/**
 * Persian text normalization utilities for search indexing
 * These utilities prepare Persian text for optimal search performance
 */

/**
 * Normalize Persian/Arabic characters to standard Persian
 * Handles character variants and zero-width characters
 */
export function normalizePersianForSearch(text: string): string {
  if (!text) return '';

  return (
    text
      // Normalize Arabic characters to Persian equivalents
      .replace(/ي/g, 'ی') // Arabic Yeh (U+064A) to Persian Yeh (U+06CC)
      .replace(/ك/g, 'ک') // Arabic Kaf (U+0643) to Persian Kaf (U+06A9)
      .replace(/ە/g, 'ه') // Kurdish Heh to Persian Heh

      // Normalize different forms of Alef
      .replace(/[أإآ]/g, 'ا') // Various Alef forms to standard Alef

      // Normalize Hamza variants
      .replace(/ؤ/g, 'و') // Waw with Hamza to Waw
      .replace(/ئ/g, 'ی') // Yeh with Hamza to Yeh

      // Remove diacritics (harakat) - they don't affect meaning in search
      .replace(/[\u064B-\u065F]/g, '')

      // Normalize zero-width non-joiner (ZWNJ) - used in Persian compound words
      // Keep single ZWNJ but remove multiple consecutive ones
      .replace(/\u200C+/g, '\u200C')

      // Remove other zero-width characters that don't affect search
      .replace(/[\u200B\u200D\u200E\u200F\uFEFF]/g, '')

      // Normalize whitespace
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * Remove all diacritics from Persian text
 * Diacritics (harakat) are vowel marks that are rarely used in modern Persian
 */
export function removePersianDiacritics(text: string): string {
  if (!text) return '';

  // Remove all Arabic diacritical marks (U+064B to U+065F)
  return text.replace(/[\u064B-\u065F]/g, '');
}

/**
 * Prepare Persian text for indexing in Typesense
 * Combines normalization and cleanup for optimal search performance
 */
export function preparePersianTextForIndexing(text: string): string {
  if (!text) return '';

  // Apply normalization
  let normalized = normalizePersianForSearch(text);

  // Convert to lowercase (Persian letters don't have case, but Latin might be mixed in)
  normalized = normalized.toLowerCase();

  return normalized;
}

/**
 * Prepare search query for Persian text
 * Applies same normalization as indexing to ensure matching
 */
export function preparePersianSearchQuery(query: string): string {
  return preparePersianTextForIndexing(query);
}

/**
 * Check if text contains Persian characters
 */
export function hasPersianCharacters(text: string): boolean {
  // Persian/Arabic Unicode range: U+0600 to U+06FF
  return /[\u0600-\u06FF]/.test(text);
}

/**
 * Tokenize Persian text for search
 * Splits on whitespace and Persian punctuation
 */
export function tokenizePersianText(text: string): string[] {
  if (!text) return [];

  const normalized = normalizePersianForSearch(text);

  // Split on whitespace and Persian punctuation
  const tokens = normalized.split(/[\s،؛.!؟]+/);

  // Filter out empty tokens and very short ones (less than 2 characters)
  return tokens.filter((token) => token.length >= 2);
}

/**
 * Persian stemming - basic implementation
 * Removes common Persian suffixes for better search matching
 */
export function stemPersianWord(word: string): string {
  if (!word || word.length < 3) return word;

  const normalized = normalizePersianForSearch(word);

  // Common Persian suffixes (plural, possessive, etc.)
  // Note: Include ZWNJ (‌) before suffixes as it's commonly used in Persian
  const suffixes = [
    '‌ها', // plural with ZWNJ
    '‌های', // plural possessive with ZWNJ
    'ها', // plural
    'های', // plural possessive
    'ان', // plural
    'ات', // plural
    'ین', // plural
    'ی', // possessive/adjective
    'م', // my
    'ت', // your
    'ش', // his/her
    'مان', // our
    'تان', // your (plural)
    'شان', // their
  ];

  // Try to remove suffixes (longest first)
  for (const suffix of suffixes) {
    if (normalized.endsWith(suffix) && normalized.length > suffix.length + 2) {
      let result = normalized.slice(0, -suffix.length);
      // Remove trailing ZWNJ if present
      result = result.replace(/\u200C+$/, '');
      return result;
    }
  }

  // Remove trailing ZWNJ if present
  return normalized.replace(/\u200C+$/, '');
}

/**
 * Generate search variations for Persian text
 * Helps with fuzzy matching by creating common variations
 */
export function generatePersianSearchVariations(text: string): string[] {
  const variations = new Set<string>();

  // Add original normalized text
  const normalized = normalizePersianForSearch(text);
  variations.add(normalized);

  // Add version without ZWNJ
  variations.add(normalized.replace(/\u200C/g, ''));

  // Add version with spaces instead of ZWNJ
  variations.add(normalized.replace(/\u200C/g, ' '));

  // Add stemmed version
  const tokens = tokenizePersianText(text);
  const stemmed = tokens.map(stemPersianWord).join(' ');
  if (stemmed !== normalized) {
    variations.add(stemmed);
  }

  return Array.from(variations);
}
