"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SanitizationPipe = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const sanitization_service_1 = require("./sanitization.service");
let SanitizationPipe = class SanitizationPipe {
    transform(value, _metadata) {
        return this.sanitizeValue(value);
    }
    sanitizeValue(value) {
        if (value === null || value === undefined) {
            return value;
        }
        if (typeof value === 'string') {
            return sanitization_service_1.sanitizationService.sanitizePlainText(value);
        }
        if (Array.isArray(value)) {
            return value.map((item) => this.sanitizeValue(item));
        }
        if (typeof value === 'object') {
            const sanitized = {};
            for (const [key, val] of Object.entries(value)) {
                if (key.startsWith('$')) {
                    continue;
                }
                sanitized[key] = this.sanitizeValue(val);
            }
            return sanitized;
        }
        return value;
    }
};
exports.SanitizationPipe = SanitizationPipe;
exports.SanitizationPipe = SanitizationPipe = tslib_1.__decorate([
    (0, common_1.Injectable)()
], SanitizationPipe);
//# sourceMappingURL=sanitization.pipe.js.map