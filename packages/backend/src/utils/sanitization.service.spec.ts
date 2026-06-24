/**
 * Unit tests for SanitizationService and SanitizationPipe
 * Requirements: Security (Requirement 19.1, 21)
 */

import { SanitizationService, sanitizationService } from './sanitization.service';
import { SanitizationPipe } from './sanitization.pipe';

describe('SanitizationService', () => {
  let service: SanitizationService;

  beforeEach(() => {
    service = new SanitizationService();
  });

  // ─── sanitizePlainText ────────────────────────────────────────────────────

  describe('sanitizePlainText', () => {
    it('should return plain text unchanged', () => {
      expect(service.sanitizePlainText('Hello World')).toBe('Hello World');
    });

    it('should strip script tags', () => {
      const input = '<script>alert("xss")</script>Hello';
      expect(service.sanitizePlainText(input)).toBe('Hello');
    });

    it('should strip all HTML tags', () => {
      const input = '<b>bold</b> and <i>italic</i>';
      expect(service.sanitizePlainText(input)).toBe('bold and italic');
    });

    it('should strip dangerous event handler attributes', () => {
      const input = '<img src="x" onerror="alert(1)">text';
      expect(service.sanitizePlainText(input)).toBe('text');
    });

    it('should strip javascript: URIs', () => {
      const input = '<a href="javascript:alert(1)">click</a>';
      expect(service.sanitizePlainText(input)).toBe('click');
    });

    it('should preserve Persian text', () => {
      const input = 'سلام دنیا';
      expect(service.sanitizePlainText(input)).toBe('سلام دنیا');
    });

    it('should trim leading and trailing whitespace', () => {
      expect(service.sanitizePlainText('  hello  ')).toBe('hello');
    });

    it('should handle empty string', () => {
      expect(service.sanitizePlainText('')).toBe('');
    });

    it('should handle non-string input gracefully', () => {
      // The method has a type guard — non-strings pass through
      expect(service.sanitizePlainText(42 as unknown as string)).toBe(42 as unknown as string);
    });

    it('should strip nested script tags', () => {
      const input = '<div><script>evil()</script>safe</div>';
      expect(service.sanitizePlainText(input)).toBe('safe');
    });

    it('should strip SVG-based XSS payloads', () => {
      const input = '<svg onload="alert(1)">text</svg>';
      expect(service.sanitizePlainText(input)).not.toContain('onload');
      expect(service.sanitizePlainText(input)).not.toContain('<svg');
    });

    it('should strip iframe tags', () => {
      const input = '<iframe src="evil.com"></iframe>safe';
      expect(service.sanitizePlainText(input)).toBe('safe');
    });

    it('should strip data: URI in img tags', () => {
      const input = '<img src="data:text/html,<script>alert(1)</script>">text';
      expect(service.sanitizePlainText(input)).toBe('text');
    });
  });

  // ─── sanitizeRichText ─────────────────────────────────────────────────────

  describe('sanitizeRichText', () => {
    it('should preserve allowed tags', () => {
      const input = '<b>bold</b> and <i>italic</i>';
      const result = service.sanitizeRichText(input);
      expect(result).toContain('<b>bold</b>');
      expect(result).toContain('<i>italic</i>');
    });

    it('should strip script tags', () => {
      const input = '<script>alert("xss")</script><b>safe</b>';
      const result = service.sanitizeRichText(input);
      expect(result).not.toContain('<script>');
      expect(result).toContain('<b>safe</b>');
    });

    it('should strip onclick and other event handlers', () => {
      const input = '<b onclick="evil()">text</b>';
      const result = service.sanitizeRichText(input);
      expect(result).not.toContain('onclick');
      expect(result).toContain('text');
    });

    it('should strip disallowed tags like <div>', () => {
      const input = '<div>content</div>';
      const result = service.sanitizeRichText(input);
      expect(result).not.toContain('<div>');
      expect(result).toContain('content');
    });

    it('should preserve Persian text with allowed tags', () => {
      const input = '<b>متن فارسی</b>';
      expect(service.sanitizeRichText(input)).toBe('<b>متن فارسی</b>');
    });

    it('should strip javascript: URIs in href', () => {
      const input = '<a href="javascript:alert(1)">link</a>';
      const result = service.sanitizeRichText(input);
      expect(result).not.toContain('javascript:');
    });

    it('should handle empty string', () => {
      expect(service.sanitizeRichText('')).toBe('');
    });

    it('should strip style attributes', () => {
      const input = '<b style="background:url(javascript:alert(1))">text</b>';
      const result = service.sanitizeRichText(input);
      expect(result).not.toContain('style');
      expect(result).toContain('text');
    });

    it('should strip object and embed tags', () => {
      const input = '<object data="evil.swf"></object><embed src="evil.swf">safe';
      const result = service.sanitizeRichText(input);
      expect(result).not.toContain('<object');
      expect(result).not.toContain('<embed');
      expect(result).toContain('safe');
    });
  });

  // ─── sanitizeHtml (DOMPurify) ─────────────────────────────────────────────

  describe('sanitizeHtml', () => {
    it('should sanitize HTML using DOMPurify', () => {
      const input = '<script>alert("xss")</script><b>safe</b>';
      const result = service.sanitizeHtml(input);
      expect(result).not.toContain('<script>');
      expect(result).toContain('<b>safe</b>');
    });

    it('should strip event handlers', () => {
      const input = '<b onmouseover="evil()">text</b>';
      const result = service.sanitizeHtml(input);
      expect(result).not.toContain('onmouseover');
    });

    it('should handle non-string input', () => {
      expect(service.sanitizeHtml(42 as unknown as string)).toBe(42 as unknown as string);
    });
  });

  // ─── sanitizeUrl ──────────────────────────────────────────────────────────

  describe('sanitizeUrl', () => {
    it('should pass through safe https URLs', () => {
      expect(service.sanitizeUrl('https://example.com')).toBe('https://example.com');
    });

    it('should pass through safe http URLs', () => {
      expect(service.sanitizeUrl('http://example.com/path')).toBe('http://example.com/path');
    });

    it('should block javascript: URIs', () => {
      expect(service.sanitizeUrl('javascript:alert(1)')).toBe('');
    });

    it('should block data: URIs', () => {
      expect(service.sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    });

    it('should block vbscript: URIs', () => {
      expect(service.sanitizeUrl('vbscript:msgbox("xss")')).toBe('');
    });

    it('should block file: URIs', () => {
      expect(service.sanitizeUrl('file:///etc/passwd')).toBe('');
    });

    it('should handle case-insensitive dangerous schemes', () => {
      expect(service.sanitizeUrl('JAVASCRIPT:alert(1)')).toBe('');
      expect(service.sanitizeUrl('JavaScript:alert(1)')).toBe('');
    });

    it('should trim whitespace', () => {
      expect(service.sanitizeUrl('  https://example.com  ')).toBe('https://example.com');
    });

    it('should handle non-string input', () => {
      expect(service.sanitizeUrl(42 as unknown as string)).toBe(42 as unknown as string);
    });
  });

  // ─── sanitizePlainTextArray ───────────────────────────────────────────────

  describe('sanitizePlainTextArray', () => {
    it('should sanitize each element in the array', () => {
      const input = ['<b>tag1</b>', 'tag2', '<script>evil</script>tag3'];
      const result = service.sanitizePlainTextArray(input);
      expect(result).toEqual(['tag1', 'tag2', 'tag3']);
    });

    it('should return empty array for empty input', () => {
      expect(service.sanitizePlainTextArray([])).toEqual([]);
    });

    it('should handle non-array input gracefully', () => {
      const input = 'not-an-array' as unknown as string[];
      expect(service.sanitizePlainTextArray(input)).toBe(input);
    });
  });

  // ─── sanitizeMongoInput ───────────────────────────────────────────────────

  describe('sanitizeMongoInput', () => {
    it('should strip $ operators from object keys', () => {
      const input = { $gt: '', $ne: null, name: 'safe' };
      const result = service.sanitizeMongoInput(input) as Record<string, unknown>;
      expect(result).not.toHaveProperty('$gt');
      expect(result).not.toHaveProperty('$ne');
      expect(result).toHaveProperty('name', 'safe');
    });

    it('should sanitize string values', () => {
      const input = { name: '<script>evil</script>safe' };
      const result = service.sanitizeMongoInput(input) as Record<string, unknown>;
      expect(result.name).toBe('safe');
    });

    it('should handle nested objects', () => {
      const input = { user: { $where: 'evil()', name: 'safe' } };
      const result = service.sanitizeMongoInput(input) as Record<string, Record<string, unknown>>;
      expect(result.user).not.toHaveProperty('$where');
      expect(result.user).toHaveProperty('name', 'safe');
    });

    it('should handle arrays', () => {
      const input = ['<b>tag</b>', 'safe'];
      const result = service.sanitizeMongoInput(input) as string[];
      expect(result).toEqual(['tag', 'safe']);
    });

    it('should pass through numbers and booleans', () => {
      expect(service.sanitizeMongoInput(42)).toBe(42);
      expect(service.sanitizeMongoInput(true)).toBe(true);
    });

    it('should handle null', () => {
      expect(service.sanitizeMongoInput(null)).toBeNull();
    });
  });

  // ─── isNullByteSafe ───────────────────────────────────────────────────────

  describe('isNullByteSafe', () => {
    it('should return true for safe strings', () => {
      expect(service.isNullByteSafe('hello')).toBe(true);
    });

    it('should return false for strings with null bytes', () => {
      expect(service.isNullByteSafe('hello\0world')).toBe(false);
    });

    it('should return false for string that is only a null byte', () => {
      expect(service.isNullByteSafe('\0')).toBe(false);
    });
  });

  // ─── isPersianTextSafe ────────────────────────────────────────────────────

  describe('isPersianTextSafe', () => {
    it('should return true for normal Persian text', () => {
      expect(service.isPersianTextSafe('سلام دنیا')).toBe(true);
    });

    it('should return true for ASCII text', () => {
      expect(service.isPersianTextSafe('Hello World')).toBe(true);
    });

    it('should return false for strings with null bytes', () => {
      expect(service.isPersianTextSafe('hello\0')).toBe(false);
    });

    it('should return false for strings with ASCII control characters', () => {
      expect(service.isPersianTextSafe('hello\x01world')).toBe(false);
    });

    it('should return true for strings with common whitespace', () => {
      expect(service.isPersianTextSafe('hello\nworld')).toBe(true);
      expect(service.isPersianTextSafe('hello\tworld')).toBe(true);
    });

    it('should return false for non-string input', () => {
      expect(service.isPersianTextSafe(42 as unknown as string)).toBe(false);
    });
  });
});

// ─── SanitizationPipe ─────────────────────────────────────────────────────────

describe('SanitizationPipe', () => {
  let pipe: SanitizationPipe;

  beforeEach(() => {
    pipe = new SanitizationPipe();
  });

  it('should sanitize a plain string', () => {
    const result = pipe.transform('<script>evil()</script>hello', { type: 'body' });
    expect(result).toBe('hello');
  });

  it('should pass through null', () => {
    expect(pipe.transform(null, { type: 'body' })).toBeNull();
  });

  it('should pass through undefined', () => {
    expect(pipe.transform(undefined, { type: 'body' })).toBeUndefined();
  });

  it('should pass through numbers unchanged', () => {
    expect(pipe.transform(42, { type: 'body' })).toBe(42);
  });

  it('should pass through booleans unchanged', () => {
    expect(pipe.transform(true, { type: 'body' })).toBe(true);
  });

  it('should sanitize strings inside an object', () => {
    const input = { name: '<b>Alice</b>', age: 30 };
    const result = pipe.transform(input, { type: 'body' }) as Record<string, unknown>;
    expect(result.name).toBe('Alice');
    expect(result.age).toBe(30);
  });

  it('should sanitize strings inside an array', () => {
    const input = ['<script>evil()</script>tag1', 'tag2'];
    const result = pipe.transform(input, { type: 'body' }) as string[];
    expect(result).toEqual(['tag1', 'tag2']);
  });

  it('should sanitize nested objects', () => {
    const input = { user: { name: '<img onerror="x">Alice', bio: 'normal' } };
    const result = pipe.transform(input, { type: 'body' }) as Record<string, Record<string, string>>;
    expect(result.user.name).toBe('Alice');
    expect(result.user.bio).toBe('normal');
  });

  it('should preserve Persian text in objects', () => {
    const input = { title: 'عنوان فارسی', count: 5 };
    const result = pipe.transform(input, { type: 'body' }) as Record<string, unknown>;
    expect(result.title).toBe('عنوان فارسی');
    expect(result.count).toBe(5);
  });

  it('should sanitize arrays of objects', () => {
    const input = [{ tag: '<b>tag1</b>' }, { tag: 'tag2' }];
    const result = pipe.transform(input, { type: 'body' }) as Array<Record<string, string>>;
    expect(result[0].tag).toBe('tag1');
    expect(result[1].tag).toBe('tag2');
  });

  it('should strip $ operator keys from objects (NoSQL injection prevention)', () => {
    const input = { $gt: '', name: 'safe', $ne: null };
    const result = pipe.transform(input, { type: 'body' }) as Record<string, unknown>;
    expect(result).not.toHaveProperty('$gt');
    expect(result).not.toHaveProperty('$ne');
    expect(result).toHaveProperty('name', 'safe');
  });

  it('should strip $ operator keys from nested objects', () => {
    const input = { filter: { $where: 'evil()', status: 'active' } };
    const result = pipe.transform(input, { type: 'body' }) as Record<string, Record<string, unknown>>;
    expect(result.filter).not.toHaveProperty('$where');
    expect(result.filter).toHaveProperty('status', 'active');
  });
});
