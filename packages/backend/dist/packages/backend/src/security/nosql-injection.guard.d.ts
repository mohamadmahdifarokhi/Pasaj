import { CanActivate, ExecutionContext } from '@nestjs/common';
export declare function containsInjectionPattern(value: unknown): boolean;
export declare function sanitizeQueryParams(params: Record<string, unknown>): Record<string, unknown>;
export declare class NoSqlInjectionGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean;
}
//# sourceMappingURL=nosql-injection.guard.d.ts.map