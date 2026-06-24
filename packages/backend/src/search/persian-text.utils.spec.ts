import {
  normalizePersianForSearch,
  removePersianDiacritics,
  preparePersianTextForIndexing,
  preparePersianSearchQuery,
  hasPersianCharacters,
  tokenizePersianText,
  stemPersianWord,
  generatePersianSearchVariations,
} from './persian-text.utils';

describe('Persian Text Utils', () => {
  describe('normalizePersianForSearch', () => {
    it('should normalize Arabic Yeh to Persian Yeh', () => {
      const input = 'علي'; // Arabic Yeh
      const output = normalizePersianForSearch(input);
      expect(output).toBe('علی'); // Persian Yeh
    });

    it('should normalize Arabic Kaf to Persian Kaf', () => {
      const input = 'كتاب'; // Arabic Kaf
      const output = normalizePersianForSearch(input);
      expect(output).toBe('کتاب'); // Persian Kaf
    });

    it('should remove diacritics', () => {
      const input = 'کِتابٌ'; // With diacritics
      const output = normalizePersianForSearch(input);
      expect(output).not.toContain('\u064B'); // Tanwin
      expect(output).not.toContain('\u0650'); // Kasra
    });

    it('should normalize multiple consecutive ZWNJ to single', () => {
      const input = 'می‌‌‌رود'; // Multiple ZWNJ
      const output = normalizePersianForSearch(input);
      const zwnj = '\u200C';
      expect(output).toBe(`می${zwnj}رود`);
    });

    it('should normalize whitespace', () => {
      const input = 'متن   با   فاصله';
      const output = normalizePersianForSearch(input);
      expect(output).toBe('متن با فاصله');
    });

    it('should handle empty string', () => {
      expect(normalizePersianForSearch('')).toBe('');
    });

    it('should handle null/undefined', () => {
      expect(normalizePersianForSearch(null as any)).toBe('');
      expect(normalizePersianForSearch(undefined as any)).toBe('');
    });
  });

  describe('removePersianDiacritics', () => {
    it('should remove all diacritics', () => {
      const input = 'کِتابٌ مُفیدٍ';
      const output = removePersianDiacritics(input);
      expect(output).toBe('کتاب مفید');
    });

    it('should handle text without diacritics', () => {
      const input = 'کتاب مفید';
      const output = removePersianDiacritics(input);
      expect(output).toBe('کتاب مفید');
    });
  });

  describe('preparePersianTextForIndexing', () => {
    it('should normalize and lowercase', () => {
      const input = 'کِتاب Test';
      const output = preparePersianTextForIndexing(input);
      expect(output).toContain('کتاب');
      expect(output).toContain('test');
    });

    it('should handle mixed Persian and English', () => {
      const input = 'محصول Product123';
      const output = preparePersianTextForIndexing(input);
      expect(output).toContain('محصول');
      expect(output).toContain('product123');
    });
  });

  describe('preparePersianSearchQuery', () => {
    it('should prepare query same as indexing', () => {
      const query = 'جستجو';
      const indexed = preparePersianTextForIndexing(query);
      const searched = preparePersianSearchQuery(query);
      expect(searched).toBe(indexed);
    });
  });

  describe('hasPersianCharacters', () => {
    it('should detect Persian text', () => {
      expect(hasPersianCharacters('سلام')).toBe(true);
      expect(hasPersianCharacters('کتاب')).toBe(true);
    });

    it('should detect Arabic text', () => {
      expect(hasPersianCharacters('مرحبا')).toBe(true);
    });

    it('should return false for English text', () => {
      expect(hasPersianCharacters('Hello')).toBe(false);
      expect(hasPersianCharacters('Test123')).toBe(false);
    });

    it('should detect mixed text', () => {
      expect(hasPersianCharacters('Hello سلام')).toBe(true);
    });
  });

  describe('tokenizePersianText', () => {
    it('should tokenize on whitespace', () => {
      const input = 'این یک متن است';
      const tokens = tokenizePersianText(input);
      expect(tokens).toEqual(['این', 'یک', 'متن', 'است']);
    });

    it('should tokenize on Persian punctuation', () => {
      const input = 'سلام، خوبی؟';
      const tokens = tokenizePersianText(input);
      expect(tokens.length).toBeGreaterThan(0);
      expect(tokens).not.toContain('،');
    });

    it('should filter out very short tokens', () => {
      const input = 'این و یک متن';
      const tokens = tokenizePersianText(input);
      expect(tokens).not.toContain('و'); // Single character
    });

    it('should handle empty string', () => {
      expect(tokenizePersianText('')).toEqual([]);
    });
  });

  describe('stemPersianWord', () => {
    it('should remove plural suffix ها', () => {
      expect(stemPersianWord('کتاب‌ها')).toBe('کتاب');
    });

    it('should remove plural suffix های', () => {
      expect(stemPersianWord('کتاب‌های')).toBe('کتاب');
    });

    it('should remove possessive suffix ی', () => {
      expect(stemPersianWord('کتابی')).toBe('کتاب');
    });

    it('should remove possessive suffix م', () => {
      expect(stemPersianWord('کتابم')).toBe('کتاب');
    });

    it('should not stem very short words', () => {
      expect(stemPersianWord('من')).toBe('من');
    });

    it('should not over-stem', () => {
      const word = 'کتاب';
      expect(stemPersianWord(word)).toBe(word);
    });
  });

  describe('generatePersianSearchVariations', () => {
    it('should generate multiple variations', () => {
      const input = 'می‌رود';
      const variations = generatePersianSearchVariations(input);
      expect(variations.length).toBeGreaterThan(1);
    });

    it('should include normalized version', () => {
      const input = 'کتاب';
      const variations = generatePersianSearchVariations(input);
      expect(variations).toContain(normalizePersianForSearch(input));
    });

    it('should include version without ZWNJ', () => {
      const input = 'می‌رود';
      const variations = generatePersianSearchVariations(input);
      expect(variations.some((v) => !v.includes('\u200C'))).toBe(true);
    });

    it('should return unique variations', () => {
      const input = 'test';
      const variations = generatePersianSearchVariations(input);
      const uniqueVariations = new Set(variations);
      expect(variations.length).toBe(uniqueVariations.size);
    });
  });

  describe('Integration tests', () => {
    it('should handle complete Persian text processing pipeline', () => {
      const originalText = 'کِتاب‌های مُفید';
      const normalized = normalizePersianForSearch(originalText);
      const tokens = tokenizePersianText(normalized);
      const stemmed = tokens.map(stemPersianWord);

      expect(normalized).not.toContain('\u064B'); // No diacritics
      expect(tokens.length).toBeGreaterThan(0);
      expect(stemmed).toContain('کتاب'); // Stemmed from کتاب‌های
    });

    it('should ensure search query matches indexed text', () => {
      const text = 'محصول جدید';
      const indexed = preparePersianTextForIndexing(text);
      const query = preparePersianSearchQuery(text);

      expect(indexed).toBe(query);
    });
  });
});
