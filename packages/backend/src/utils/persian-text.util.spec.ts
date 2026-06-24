/**
 * Persian Text Utility Tests
 * Tests for Persian (Farsi) text encoding, validation, and RTL markers
 * Requirements: 3.10, 18.6
 */

import {
  containsPersianText,
  validateUtf8Encoding,
  addRtlMarkers,
  removeRtlMarkers,
  normalizePersianText,
  prepareCaptionForStorage,
  prepareCaptionForDisplay,
  detectTextDirection,
  getUtf8ByteSize,
  validateCaptionLength,
  RTL_MARKERS,
} from './persian-text.util';

describe('Persian Text Utility', () => {
  describe('containsPersianText', () => {
    it('should detect Persian text', () => {
      expect(containsPersianText('سلام دنیا')).toBe(true);
      expect(containsPersianText('این یک متن فارسی است')).toBe(true);
      expect(containsPersianText('محصول جدید')).toBe(true);
    });

    it('should detect Arabic text', () => {
      expect(containsPersianText('مرحبا')).toBe(true);
      expect(containsPersianText('العربية')).toBe(true);
    });

    it('should return false for English text', () => {
      expect(containsPersianText('Hello World')).toBe(false);
      expect(containsPersianText('This is English text')).toBe(false);
    });

    it('should return false for empty or null text', () => {
      expect(containsPersianText('')).toBe(false);
      expect(containsPersianText(null as any)).toBe(false);
      expect(containsPersianText(undefined as any)).toBe(false);
    });

    it('should detect Persian in mixed text', () => {
      expect(containsPersianText('Hello سلام')).toBe(true);
      expect(containsPersianText('Product: محصول')).toBe(true);
    });
  });

  describe('validateUtf8Encoding', () => {
    it('should validate proper UTF-8 Persian text', () => {
      expect(validateUtf8Encoding('سلام دنیا')).toBe(true);
      expect(validateUtf8Encoding('این یک متن فارسی است')).toBe(true);
    });

    it('should validate English text', () => {
      expect(validateUtf8Encoding('Hello World')).toBe(true);
    });

    it('should validate mixed text', () => {
      expect(validateUtf8Encoding('Hello سلام')).toBe(true);
    });

    it('should validate empty text', () => {
      expect(validateUtf8Encoding('')).toBe(true);
    });

    it('should validate text with emojis', () => {
      expect(validateUtf8Encoding('سلام 👋')).toBe(true);
      expect(validateUtf8Encoding('Hello 🌍')).toBe(true);
    });

    it('should validate text with special Persian characters', () => {
      expect(validateUtf8Encoding('پ چ ژ گ')).toBe(true);
      expect(validateUtf8Encoding('ی ک')).toBe(true);
    });
  });

  describe('addRtlMarkers', () => {
    it('should add RTL markers to Persian text', () => {
      const text = 'سلام دنیا';
      const result = addRtlMarkers(text);

      expect(result).toContain(RTL_MARKERS.RLI);
      expect(result).toContain(RTL_MARKERS.PDI);
      expect(result).toBe(`${RTL_MARKERS.RLI}${text}${RTL_MARKERS.PDI}`);
    });

    it('should not add RTL markers to English text', () => {
      const text = 'Hello World';
      const result = addRtlMarkers(text);

      expect(result).toBe(text);
      expect(result).not.toContain(RTL_MARKERS.RLI);
    });

    it('should add RTL markers to mixed text with Persian', () => {
      const text = 'Hello سلام';
      const result = addRtlMarkers(text);

      expect(result).toContain(RTL_MARKERS.RLI);
      expect(result).toContain(RTL_MARKERS.PDI);
    });

    it('should handle empty text', () => {
      expect(addRtlMarkers('')).toBe('');
      expect(addRtlMarkers(null as any)).toBe(null);
    });
  });

  describe('removeRtlMarkers', () => {
    it('should remove RTL markers from text', () => {
      const text = `${RTL_MARKERS.RLI}سلام دنیا${RTL_MARKERS.PDI}`;
      const result = removeRtlMarkers(text);

      expect(result).toBe('سلام دنیا');
      expect(result).not.toContain(RTL_MARKERS.RLI);
      expect(result).not.toContain(RTL_MARKERS.PDI);
    });

    it('should remove all types of RTL markers', () => {
      const text = `${RTL_MARKERS.RLM}${RTL_MARKERS.RLE}سلام${RTL_MARKERS.PDF}${RTL_MARKERS.RLO}`;
      const result = removeRtlMarkers(text);

      expect(result).toBe('سلام');
    });

    it('should handle text without RTL markers', () => {
      const text = 'سلام دنیا';
      expect(removeRtlMarkers(text)).toBe(text);
    });

    it('should handle empty text', () => {
      expect(removeRtlMarkers('')).toBe('');
    });
  });

  describe('normalizePersianText', () => {
    it('should convert Arabic Yeh to Persian Yeh', () => {
      const text = 'علي'; // Arabic Yeh (ي)
      const result = normalizePersianText(text);

      expect(result).toBe('علی'); // Persian Yeh (ی)
    });

    it('should convert Arabic Kaf to Persian Kaf', () => {
      const text = 'كتاب'; // Arabic Kaf (ك)
      const result = normalizePersianText(text);

      expect(result).toBe('کتاب'); // Persian Kaf (ک)
    });

    it('should remove zero-width characters', () => {
      const text = 'سلام\u200Cدنیا'; // Contains ZWNJ
      const result = normalizePersianText(text);

      expect(result).toBe('سلامدنیا');
    });

    it('should handle text without normalization needs', () => {
      const text = 'سلام دنیا';
      expect(normalizePersianText(text)).toBe(text);
    });

    it('should handle empty text', () => {
      expect(normalizePersianText('')).toBe('');
    });
  });

  describe('prepareCaptionForStorage', () => {
    it('should prepare Persian caption for storage', () => {
      const caption = 'این یک محتوای عالی است';
      const result = prepareCaptionForStorage(caption);

      expect(result.isValid).toBe(true);
      expect(result.hasPersianText).toBe(true);
      expect(result.caption).toContain(RTL_MARKERS.RLI);
      expect(result.caption).toContain(RTL_MARKERS.PDI);
      expect(result.error).toBeUndefined();
    });

    it('should prepare English caption without RTL markers', () => {
      const caption = 'This is a great product';
      const result = prepareCaptionForStorage(caption);

      expect(result.isValid).toBe(true);
      expect(result.hasPersianText).toBe(false);
      expect(result.caption).toBe(caption);
      expect(result.caption).not.toContain(RTL_MARKERS.RLI);
    });

    it('should normalize Persian text before storage', () => {
      const caption = 'علي كتاب'; // Arabic Yeh and Kaf
      const result = prepareCaptionForStorage(caption);

      expect(result.isValid).toBe(true);
      expect(result.hasPersianText).toBe(true);
      expect(result.caption).toContain('علی'); // Persian Yeh
      expect(result.caption).toContain('کتاب'); // Persian Kaf
    });

    it('should handle empty caption', () => {
      const result = prepareCaptionForStorage('');

      expect(result.isValid).toBe(true);
      expect(result.hasPersianText).toBe(false);
      expect(result.caption).toBe('');
    });

    it('should validate UTF-8 encoding', () => {
      const caption = 'سلام دنیا';
      const result = prepareCaptionForStorage(caption);

      expect(result.isValid).toBe(true);
    });

    it('should handle mixed Persian and English text', () => {
      const caption = 'Product: محصول جدید';
      const result = prepareCaptionForStorage(caption);

      expect(result.isValid).toBe(true);
      expect(result.hasPersianText).toBe(true);
      expect(result.caption).toContain(RTL_MARKERS.RLI);
    });
  });

  describe('prepareCaptionForDisplay', () => {
    it('should remove RTL markers for display', () => {
      const caption = `${RTL_MARKERS.RLI}سلام دنیا${RTL_MARKERS.PDI}`;
      const result = prepareCaptionForDisplay(caption);

      expect(result).toBe('سلام دنیا');
      expect(result).not.toContain(RTL_MARKERS.RLI);
      expect(result).not.toContain(RTL_MARKERS.PDI);
    });

    it('should handle caption without RTL markers', () => {
      const caption = 'Hello World';
      expect(prepareCaptionForDisplay(caption)).toBe(caption);
    });

    it('should handle empty caption', () => {
      expect(prepareCaptionForDisplay('')).toBe('');
    });
  });

  describe('detectTextDirection', () => {
    it('should detect RTL for Persian text', () => {
      expect(detectTextDirection('سلام دنیا')).toBe('rtl');
      expect(detectTextDirection('این یک متن فارسی است')).toBe('rtl');
    });

    it('should detect LTR for English text', () => {
      expect(detectTextDirection('Hello World')).toBe('ltr');
      expect(detectTextDirection('This is English')).toBe('ltr');
    });

    it('should detect RTL for mixed text with Persian', () => {
      expect(detectTextDirection('Hello سلام')).toBe('rtl');
    });

    it('should return auto for empty text', () => {
      expect(detectTextDirection('')).toBe('auto');
    });
  });

  describe('getUtf8ByteSize', () => {
    it('should calculate byte size for Persian text', () => {
      // Persian characters are typically 2 bytes each in UTF-8
      const text = 'سلام'; // 4 characters
      const byteSize = getUtf8ByteSize(text);

      expect(byteSize).toBeGreaterThan(4); // More than 1 byte per character
      expect(byteSize).toBe(Buffer.byteLength(text, 'utf8'));
    });

    it('should calculate byte size for English text', () => {
      const text = 'Hello'; // 5 characters
      const byteSize = getUtf8ByteSize(text);

      expect(byteSize).toBe(5); // 1 byte per character
    });

    it('should calculate byte size for mixed text', () => {
      const text = 'Hello سلام';
      const byteSize = getUtf8ByteSize(text);

      expect(byteSize).toBeGreaterThan(text.length);
    });

    it('should return 0 for empty text', () => {
      expect(getUtf8ByteSize('')).toBe(0);
    });

    it('should handle emojis correctly', () => {
      const text = '👋'; // Emoji is 4 bytes in UTF-8
      const byteSize = getUtf8ByteSize(text);

      expect(byteSize).toBe(4);
    });
  });

  describe('validateCaptionLength', () => {
    it('should validate caption within byte limit', () => {
      const caption = 'سلام دنیا';
      const result = validateCaptionLength(caption, 5000);

      expect(result.isValid).toBe(true);
      expect(result.byteSize).toBeGreaterThan(0);
      expect(result.error).toBeUndefined();
    });

    it('should reject caption exceeding byte limit', () => {
      const caption = 'سلام دنیا';
      const result = validateCaptionLength(caption, 5); // Very small limit

      expect(result.isValid).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error).toContain('exceeds maximum size');
    });

    it('should validate empty caption', () => {
      const result = validateCaptionLength('', 5000);

      expect(result.isValid).toBe(true);
      expect(result.byteSize).toBe(0);
    });

    it('should use default max bytes if not specified', () => {
      const caption = 'سلام دنیا';
      const result = validateCaptionLength(caption);

      expect(result.isValid).toBe(true);
    });

    it('should calculate byte size correctly for Persian text', () => {
      const caption = 'سلام'; // 4 Persian characters
      const result = validateCaptionLength(caption, 5000);

      expect(result.byteSize).toBeGreaterThan(4); // More than 1 byte per character
    });
  });

  describe('Integration: Full caption processing workflow', () => {
    it('should process Persian caption through full workflow', () => {
      const originalCaption = 'این یک محتوای عالی است';

      // Step 1: Prepare for storage
      const storageResult = prepareCaptionForStorage(originalCaption);
      expect(storageResult.isValid).toBe(true);
      expect(storageResult.hasPersianText).toBe(true);

      const storedCaption = storageResult.caption;
      expect(storedCaption).toContain(RTL_MARKERS.RLI);
      expect(storedCaption).toContain(RTL_MARKERS.PDI);

      // Step 2: Prepare for display
      const displayCaption = prepareCaptionForDisplay(storedCaption);
      expect(displayCaption).not.toContain(RTL_MARKERS.RLI);
      expect(displayCaption).not.toContain(RTL_MARKERS.PDI);

      // Step 3: Verify text direction
      const direction = detectTextDirection(displayCaption);
      expect(direction).toBe('rtl');
    });

    it('should handle mixed Persian and English caption', () => {
      const originalCaption = 'Product: محصول جدید - New Product';

      const storageResult = prepareCaptionForStorage(originalCaption);
      expect(storageResult.isValid).toBe(true);
      expect(storageResult.hasPersianText).toBe(true);

      const displayCaption = prepareCaptionForDisplay(storageResult.caption);
      expect(displayCaption).toContain('محصول');
      expect(displayCaption).toContain('Product');
    });

    it('should preserve text integrity through storage and display cycle', () => {
      const originalCaption = 'سلام دنیا';

      // Storage
      const storageResult = prepareCaptionForStorage(originalCaption);
      const storedCaption = storageResult.caption;

      // Display
      const displayCaption = prepareCaptionForDisplay(storedCaption);

      // Verify integrity (normalized version)
      const normalizedOriginal = normalizePersianText(originalCaption);
      expect(displayCaption).toBe(normalizedOriginal);
    });
  });

  describe('Edge cases and error handling', () => {
    it('should handle very long Persian text', () => {
      const longText = 'سلام '.repeat(1000);
      const result = prepareCaptionForStorage(longText);

      expect(result.isValid).toBe(true);
      expect(result.hasPersianText).toBe(true);
    });

    it('should handle text with multiple RTL markers', () => {
      const text = `${RTL_MARKERS.RLI}${RTL_MARKERS.RLI}سلام${RTL_MARKERS.PDI}${RTL_MARKERS.PDI}`;
      const result = removeRtlMarkers(text);

      expect(result).toBe('سلام');
    });

    it('should handle text with special characters', () => {
      const text = 'سلام! دنیا؟ #محصول @فروشگاه';
      const result = prepareCaptionForStorage(text);

      expect(result.isValid).toBe(true);
      expect(result.hasPersianText).toBe(true);
    });

    it('should handle text with numbers', () => {
      const text = 'قیمت: ۱۲۳۴۵۶ تومان';
      const result = prepareCaptionForStorage(text);

      expect(result.isValid).toBe(true);
      expect(result.hasPersianText).toBe(true);
    });
  });
});
