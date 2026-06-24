"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminRoleGuard = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
let AdminRoleGuard = class AdminRoleGuard {
    canActivate(context) {
        const request = context.switchToHttp().getRequest();
        const user = request.user;
        if (!user || !user.isAdmin) {
            throw new common_1.ForbiddenException('دسترسی به این بخش فقط برای مدیران سیستم مجاز است');
        }
        return true;
    }
};
exports.AdminRoleGuard = AdminRoleGuard;
exports.AdminRoleGuard = AdminRoleGuard = tslib_1.__decorate([
    (0, common_1.Injectable)()
], AdminRoleGuard);
//# sourceMappingURL=admin-role.guard.js.map