"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NoSqlInjectionGuard = void 0;
exports.containsInjectionPattern = containsInjectionPattern;
exports.sanitizeQueryParams = sanitizeQueryParams;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const MONGO_OPERATOR_PATTERN = /^\$[a-zA-Z]+$/;
function containsInjectionPattern(value) {
    if (typeof value === 'string') {
        return MONGO_OPERATOR_PATTERN.test(value);
    }
    if (Array.isArray(value)) {
        return value.some((item) => containsInjectionPattern(item));
    }
    if (value !== null && typeof value === 'object') {
        for (const [key, val] of Object.entries(value)) {
            if (key.startsWith('$')) {
                return true;
            }
            if (containsInjectionPattern(val)) {
                return true;
            }
        }
    }
    return false;
}
function sanitizeQueryParams(params) {
    if (!params || typeof params !== 'object') {
        return params;
    }
    const sanitized = {};
    for (const [key, value] of Object.entries(params)) {
        if (key.startsWith('$')) {
            continue;
        }
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
            const obj = value;
            const cleanObj = {};
            for (const [k, v] of Object.entries(obj)) {
                if (!k.startsWith('$')) {
                    cleanObj[k] = v;
                }
            }
            sanitized[key] = cleanObj;
        }
        else if (Array.isArray(value)) {
            sanitized[key] = value.filter((item) => !(typeof item === 'string' && MONGO_OPERATOR_PATTERN.test(item)));
        }
        else {
            sanitized[key] = value;
        }
    }
    return sanitized;
}
let NoSqlInjectionGuard = class NoSqlInjectionGuard {
    canActivate(context) {
        const request = context.switchToHttp().getRequest();
        if (request.query && typeof request.query === 'object') {
            for (const key of Object.keys(request.query)) {
                if (key.startsWith('$')) {
                    throw new common_1.BadRequestException('درخواست حاوی پارامترهای غیرمجاز است');
                }
            }
            for (const [, value] of Object.entries(request.query)) {
                if (value !== null && typeof value === 'object') {
                    if (containsInjectionPattern(value)) {
                        throw new common_1.BadRequestException('درخواست حاوی پارامترهای غیرمجاز است');
                    }
                }
            }
            request.query = sanitizeQueryParams(request.query);
        }
        if (request.params && typeof request.params === 'object') {
            for (const [key, value] of Object.entries(request.params)) {
                if (key.startsWith('$')) {
                    throw new common_1.BadRequestException('درخواست حاوی پارامترهای غیرمجاز است');
                }
                if (typeof value === 'string' && value.startsWith('$')) {
                    throw new common_1.BadRequestException('درخواست حاوی پارامترهای غیرمجاز است');
                }
            }
        }
        return true;
    }
};
exports.NoSqlInjectionGuard = NoSqlInjectionGuard;
exports.NoSqlInjectionGuard = NoSqlInjectionGuard = tslib_1.__decorate([
    (0, common_1.Injectable)()
], NoSqlInjectionGuard);
//# sourceMappingURL=nosql-injection.guard.js.map