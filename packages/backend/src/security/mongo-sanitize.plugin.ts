/**
 * Mongoose Plugin: NoSQL Injection Prevention
 *
 * This plugin adds a pre-hook to all Mongoose queries to sanitize filter conditions,
 * preventing NoSQL injection attacks at the database layer (defense-in-depth).
 *
 * It strips dangerous MongoDB operators ($where, $expr, $function, $accumulator)
 * from query filters before they reach the database.
 *
 * Requirements: 19.1 (Security and Authentication)
 */

import { Schema } from 'mongoose';

/**
 * MongoDB operators that are considered dangerous and should never appear
 * in user-provided query filters. These operators allow arbitrary code execution
 * or can be used to bypass access controls.
 */
export const DANGEROUS_OPERATORS = [
  '$where',
  '$expr',
  '$function',
  '$accumulator',
  '$merge',
  '$out',
  '$lookup',
] as const;

/**
 * Recursively strips dangerous operators from a query filter object.
 * Returns a sanitized copy of the filter.
 *
 * @param filter - The query filter object to sanitize
 * @returns A sanitized copy with dangerous operators removed
 */
export function sanitizeQueryFilter(filter: Record<string, unknown>): Record<string, unknown> {
  if (!filter || typeof filter !== 'object' || Array.isArray(filter)) {
    return filter;
  }

  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(filter)) {
    // Skip dangerous operators entirely
    if (DANGEROUS_OPERATORS.includes(key as (typeof DANGEROUS_OPERATORS)[number])) {
      continue;
    }

    // Recursively sanitize nested objects (e.g., { field: { $gt: 5 } } is fine,
    // but { $where: "..." } is not)
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      sanitized[key] = sanitizeQueryFilter(value as Record<string, unknown>);
    } else if (Array.isArray(value)) {
      // Sanitize arrays (e.g., $and, $or conditions)
      sanitized[key] = value.map((item) => {
        if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
          return sanitizeQueryFilter(item as Record<string, unknown>);
        }
        return item;
      });
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

/**
 * Mongoose plugin that sanitizes query filters to prevent NoSQL injection.
 * Applies to find, findOne, updateOne, updateMany, deleteOne, deleteMany,
 * countDocuments, and other query operations.
 *
 * Usage:
 *   schema.plugin(mongoSanitizePlugin);
 *
 * Or globally:
 *   mongoose.plugin(mongoSanitizePlugin);
 */
export function mongoSanitizePlugin(schema: Schema): void {
  // List of query middleware hooks to protect
  const queryHooks: string[] = [
    'find',
    'findOne',
    'findOneAndUpdate',
    'findOneAndDelete',
    'findOneAndReplace',
    'updateOne',
    'updateMany',
    'deleteOne',
    'deleteMany',
    'countDocuments',
    'estimatedDocumentCount',
    'replaceOne',
  ];

  for (const hook of queryHooks) {
    schema.pre(hook as any, function (this: any, next: () => void) {
      const filter = this.getFilter?.();
      if (filter && typeof filter === 'object') {
        const sanitized = sanitizeQueryFilter(filter);
        this.setQuery(sanitized);
      }
      next();
    });
  }
}
