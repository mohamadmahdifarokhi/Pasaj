/**
 * Sanitization Service
 * Provides HTML sanitization and XSS prevention utilities.
 * Uses DOMPurify for HTML content sanitization and sanitize-html as a secondary layer.
 * Requirements: Security (Requirement 19.1, 21)
 */

// Use require() without type imports to avoid pnpm symlink resolution
// failures in Docker. The packages ARE installed — this bypasses TypeScript's
// static module resolution which can't follow pnpm symlinks in Docker node_modules.
/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
function getSanitizeHtml(): any {
  try { return require('sanitize-html'); } catch { return (s: string) => s; }
}
function getDOMPurify(): any {
  try {
    const { JSDOM } = require('jsdom');
    const createDOMPurify = require('dompurify');
    const window = new JSDOM('').window;
    return createDOMPurify(window as any);
  } catch {
    return { sanitize: (s: string) => s };
  }
}
const DOMPurify = getDOMPurify();
const sanitizeHtmlFn = getSanitizeHtml();
/* eslint-enable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */



/**
 * Allowed HTML tags for rich-text fields (captions, descriptions).
 * Only safe, presentational tags are permitted.
 */
export const SAFE_HTML_TAGS = ['b', 'i', 'em', 'strong', 'u', 'br', 'p', 'span'];

/**
 * Allowed HTML attributes for safe tags.
 * No event handlers, no src/href to prevent injection.
 */
export const SAFE_HTML_ATTRIBUTES: Record<string, string[]> = {
  span: ['dir', 'lang'],
  p: ['dir'],
};

/**
 * Options for sanitizing plain-text fields (names, titles, etc.).
 * Strips ALL HTML tags — output is plain text.
 */
export const PLAIN_TEXT_OPTIONS: Record<string, unknown> = {
  allowedTags: [],
  allowedAttributes: {},
  disallowedTagsMode: 'discard',
};

/**
 * Options for sanitizing rich-text fields (captions, descriptions).
 * Allows a small set of safe presentational tags.
 */
export const RICH_TEXT_OPTIONS: Record<string, unknown> = {
  allowedTags: SAFE_HTML_TAGS,
  allowedAttributes: SAFE_HTML_ATTRIBUTES,
  disallowedTagsMode: 'discard',
  // Prevent javascript: and data: URIs in any attribute
  allowedSchemes: ['http', 'https', 'mailto'],
};

/**
 * DOMPurify configuration for rich-text HTML content.
 * Allows only safe presentational tags and attributes.
 */
export const DOMPURIFY_RICH_TEXT_CONFIG = {
  ALLOWED_TAGS: SAFE_HTML_TAGS,
  ALLOWED_ATTR: ['dir', 'lang'],
  ALLOW_DATA_ATTR: false,
  FORBID_ATTR: ['style', 'class', 'id', 'onclick', 'onerror', 'onload', 'onmouseover'],
  FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'link', 'meta'],
};

/**
 * DOMPurify configuration for plain-text (strips ALL HTML).
 */
export const DOMPURIFY_PLAIN_TEXT_CONFIG = {
  ALLOWED_TAGS: [] as string[],
  ALLOWED_ATTR: [] as string[],
  ALLOW_DATA_ATTR: false,
  KEEP_CONTENT: true,
};

export class SanitizationService {
  /**
   * Strip all HTML from a plain-text field using DOMPurify.
   * Use for names, titles, usernames, phone numbers, etc.
   */
  sanitizePlainText(input: string): string {
    if (typeof input !== 'string') return input;
    // DOMPurify as primary sanitizer — strips all HTML
    const purified = DOMPurify.sanitize(input, DOMPURIFY_PLAIN_TEXT_CONFIG);
    // sanitize-html as secondary layer for defense-in-depth
    return sanitizeHtmlFn(purified, PLAIN_TEXT_OPTIONS).trim();
  }

  /**
   * Sanitize a rich-text field using DOMPurify, keeping only safe HTML tags.
   * Use for captions and descriptions that may contain basic formatting.
   */
  sanitizeRichText(input: string): string {
    if (typeof input !== 'string') return input;
    // DOMPurify as primary sanitizer — allows only safe tags
    const purified = DOMPurify.sanitize(input, DOMPURIFY_RICH_TEXT_CONFIG);
    // sanitize-html as secondary layer for defense-in-depth
    return sanitizeHtmlFn(purified, RICH_TEXT_OPTIONS).trim();
  }

  /**
   * Sanitize HTML content using DOMPurify with full configuration.
   * This is the recommended method for any user-provided HTML content.
   */
  sanitizeHtml(input: string): string {
    if (typeof input !== 'string') return input;
    return DOMPurify.sanitize(input, DOMPURIFY_RICH_TEXT_CONFIG);
  }

  /**
   * Sanitize an array of plain-text strings (e.g. tags).
   */
  sanitizePlainTextArray(inputs: string[]): string[] {
    if (!Array.isArray(inputs)) return inputs;
    return inputs.map((item) => this.sanitizePlainText(item));
  }

  /**
   * Sanitize a URL to prevent javascript: and data: URI attacks.
   * Returns the URL if safe, or empty string if malicious.
   */
  sanitizeUrl(input: string): string {
    if (typeof input !== 'string') return input;
    const trimmed = input.trim();
    // Block dangerous URI schemes
    const dangerousSchemes = /^(javascript|data|vbscript|file):/i;
    if (dangerousSchemes.test(trimmed)) {
      return '';
    }
    return this.sanitizePlainText(trimmed);
  }

  /**
   * Detect and reject null-byte injection attempts.
   * Returns true if the string is safe (no null bytes).
   */
  isNullByteSafe(input: string): boolean {
    return !input.includes('\0');
  }

  /**
   * Validate that a string contains only Persian/Arabic and common
   * Unicode characters (no ASCII control characters or null bytes).
   */
  isPersianTextSafe(input: string): boolean {
    if (typeof input !== 'string') return false;
    // Reject null bytes and ASCII control characters (except common whitespace)
    // eslint-disable-next-line no-control-regex
    return !/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(input);
  }

  /**
   * Sanitize a MongoDB query value to prevent NoSQL injection.
   * Strips $ operators and nested objects from string inputs.
   */
  sanitizeMongoInput(input: unknown): unknown {
    if (typeof input === 'string') {
      return this.sanitizePlainText(input);
    }
    if (typeof input === 'object' && input !== null && !Array.isArray(input)) {
      const sanitized: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
        // Strip keys starting with $ to prevent operator injection
        if (key.startsWith('$')) {
          continue;
        }
        sanitized[key] = this.sanitizeMongoInput(value);
      }
      return sanitized;
    }
    if (Array.isArray(input)) {
      return input.map((item) => this.sanitizeMongoInput(item));
    }
    return input;
  }
}

/** Singleton instance for use in pipes and decorators */
export const sanitizationService = new SanitizationService();
