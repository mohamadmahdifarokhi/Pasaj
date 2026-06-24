/**
 * NoSQL Injection Prevention Guard
 *
 * This guard inspects incoming request query parameters and route params
 * for NoSQL injection patterns. The global SanitizationPipe handles request
 * bodies, but query parameters and route params need separate protection.
 *
 * It rejects requests containing MongoDB operator patterns ($gt, $ne, etc.)
 * in query string values or route parameters.
 *
 * Requirements: 19.1 (Security and Authentication)
 */

import {
  Injectable,
  CanActivate,
  ExecutionContext,
  BadRequestException,
} from '@nestjs/common';

/**
 * Pattern that matches MongoDB operator syntax in string values.
 * Detects attempts to inject operators via query parameters.
 */
const MONGO_OPERATOR_PATTERN = /^\$[a-zA-Z]+$/;

/**
 * Checks if a value contains potential NoSQL injection patterns.
 * Inspects strings, arrays, and nested objects recursively.
 */
export function containsInjectionPattern(value: unknown): boolean {
  if (typeof value === 'string') {
    return MONGO_OPERATOR_PATTERN.test(value);
  }

  if (Array.isArray(value)) {
    return value.some((item) => containsInjectionPattern(item));
  }

  if (value !== null && typeof value === 'object') {
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      // Check if key itself is a MongoDB operator
      if (key.startsWith('$')) {
        return true;
      }
      // Recursively check values
      if (containsInjectionPattern(val)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Sanitizes query parameters by stripping any keys or values that
 * contain MongoDB operator patterns. Returns a clean copy.
 */
export function sanitizeQueryParams(
  params: Record<string, unknown>,
): Record<string, unknown> {
  if (!params || typeof params !== 'object') {
    return params;
  }

  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(params)) {
    // Skip keys that look like MongoDB operators
    if (key.startsWith('$')) {
      continue;
    }

    // For string values, pass through (they'll be validated by DTOs)
    // For object/array values (parsed query params), sanitize recursively
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const obj = value as Record<string, unknown>;
      const cleanObj: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (!k.startsWith('$')) {
          cleanObj[k] = v;
        }
      }
      sanitized[key] = cleanObj;
    } else if (Array.isArray(value)) {
      sanitized[key] = value.filter(
        (item) => !(typeof item === 'string' && MONGO_OPERATOR_PATTERN.test(item)),
      );
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

@Injectable()
export class NoSqlInjectionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    // Sanitize query parameters
    if (request.query && typeof request.query === 'object') {
      // Check for injection patterns in query keys
      for (const key of Object.keys(request.query)) {
        if (key.startsWith('$')) {
          throw new BadRequestException(
            'درخواست حاوی پارامترهای غیرمجاز است', // "Request contains invalid parameters"
          );
        }
      }

      // Check for injection patterns in query values (object-style injection)
      for (const [, value] of Object.entries(request.query)) {
        if (value !== null && typeof value === 'object') {
          if (containsInjectionPattern(value)) {
            throw new BadRequestException(
              'درخواست حاوی پارامترهای غیرمجاز است',
            );
          }
        }
      }

      // Sanitize the query params in-place
      request.query = sanitizeQueryParams(request.query);
    }

    // Sanitize route parameters
    if (request.params && typeof request.params === 'object') {
      for (const [key, value] of Object.entries(request.params)) {
        if (key.startsWith('$')) {
          throw new BadRequestException(
            'درخواست حاوی پارامترهای غیرمجاز است',
          );
        }
        // Route params should be simple strings (IDs, slugs)
        if (typeof value === 'string' && value.startsWith('$')) {
          throw new BadRequestException(
            'درخواست حاوی پارامترهای غیرمجاز است',
          );
        }
      }
    }

    return true;
  }
}
