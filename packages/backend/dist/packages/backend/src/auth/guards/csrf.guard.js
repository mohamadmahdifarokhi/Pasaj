"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CsrfGuard = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
let CsrfGuard = class CsrfGuard {
    canActivate(context) {
        const request = context.switchToHttp().getRequest();
        if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
            return true;
        }
        const csrfCookie = request.cookies?.['csrf_token'];
        const csrfHeader = request.headers['x-csrf-token'];
        if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
            throw new common_1.ForbiddenException('توکن CSRF نامعتبر است');
        }
        return true;
    }
};
exports.CsrfGuard = CsrfGuard;
exports.CsrfGuard = CsrfGuard = tslib_1.__decorate([
    (0, common_1.Injectable)()
], CsrfGuard);
//# sourceMappingURL=csrf.guard.js.map