"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SessionGuard = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const session_service_1 = require("../session.service");
let SessionGuard = class SessionGuard {
    sessionService;
    constructor(sessionService) {
        this.sessionService = sessionService;
    }
    async canActivate(context) {
        const request = context.switchToHttp().getRequest();
        const sessionId = request.cookies?.['session_id'];
        if (!sessionId) {
            throw new common_1.UnauthorizedException('نشست فعالی یافت نشد');
        }
        const sessionData = await this.sessionService.getSession(sessionId);
        if (!sessionData) {
            throw new common_1.UnauthorizedException('نشست نامعتبر یا منقضی شده است');
        }
        request.session = sessionData;
        request.sessionId = sessionId;
        return true;
    }
};
exports.SessionGuard = SessionGuard;
exports.SessionGuard = SessionGuard = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [session_service_1.SessionService])
], SessionGuard);
//# sourceMappingURL=session.guard.js.map