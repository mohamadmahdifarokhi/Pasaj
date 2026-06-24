import { Schema } from 'mongoose';
export declare const DANGEROUS_OPERATORS: readonly ["$where", "$expr", "$function", "$accumulator", "$merge", "$out", "$lookup"];
export declare function sanitizeQueryFilter(filter: Record<string, unknown>): Record<string, unknown>;
export declare function mongoSanitizePlugin(schema: Schema): void;
//# sourceMappingURL=mongo-sanitize.plugin.d.ts.map