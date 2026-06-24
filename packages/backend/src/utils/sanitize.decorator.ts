/**
 * Sanitization Decorators for DTO fields.
 * Use @SanitizePlainText() on name/title/tag fields.
 * Use @SanitizeRichText() on caption/description fields that allow basic HTML.
 * Use @SanitizeUrl() on URL fields to prevent javascript: and data: URI attacks.
 * Requirements: Security (Requirement 19.1, 21)
 */

import { Transform } from 'class-transformer';
import { sanitizationService } from './sanitization.service';

/**
 * Strip all HTML from a plain-text field.
 * Suitable for: names, titles, usernames, phone numbers, tags, categories.
 */
export function SanitizePlainText(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) => {
    if (typeof value === 'string') {
      return sanitizationService.sanitizePlainText(value);
    }
    if (Array.isArray(value)) {
      return sanitizationService.sanitizePlainTextArray(
        value.filter((v): v is string => typeof v === 'string'),
      );
    }
    return value;
  });
}

/**
 * Sanitize a rich-text field, keeping only safe HTML tags.
 * Uses DOMPurify for HTML content sanitization.
 * Suitable for: captions, descriptions, bio text.
 */
export function SanitizeRichText(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) => {
    if (typeof value === 'string') {
      return sanitizationService.sanitizeRichText(value);
    }
    return value;
  });
}

/**
 * Sanitize a URL field to prevent javascript: and data: URI attacks.
 * Suitable for: URLs, links, image sources, endpoints.
 */
export function SanitizeUrl(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) => {
    if (typeof value === 'string') {
      return sanitizationService.sanitizeUrl(value);
    }
    return value;
  });
}
