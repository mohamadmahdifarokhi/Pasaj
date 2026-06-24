/**
 * Global Sanitization Pipe
 * Strips XSS payloads from all string inputs before they reach controllers.
 * Applied globally in main.ts after the ValidationPipe.
 * Uses DOMPurify for HTML content sanitization.
 * Requirements: Security (Requirement 19.1, 21)
 */

import { PipeTransform, Injectable, ArgumentMetadata } from '@nestjs/common';
import { sanitizationService } from './sanitization.service';

@Injectable()
export class SanitizationPipe implements PipeTransform {
  transform(value: unknown, _metadata: ArgumentMetadata): unknown {
    return this.sanitizeValue(value);
  }

  private sanitizeValue(value: unknown): unknown {
    if (value === null || value === undefined) {
      return value;
    }

    if (typeof value === 'string') {
      return sanitizationService.sanitizePlainText(value);
    }

    if (Array.isArray(value)) {
      return value.map((item) => this.sanitizeValue(item));
    }

    if (typeof value === 'object') {
      const sanitized: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
        // Reject keys starting with $ to prevent NoSQL injection
        if (key.startsWith('$')) {
          continue;
        }
        sanitized[key] = this.sanitizeValue(val);
      }
      return sanitized;
    }

    // Numbers, booleans, etc. pass through unchanged
    return value;
  }
}
