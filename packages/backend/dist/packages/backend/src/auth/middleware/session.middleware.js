"use strict";
var SessionMiddleware_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SessionMiddleware = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const session_service_1 = require("../session.service");
let SessionMiddleware = SessionMiddleware_1 = class SessionMiddleware {
    sessionService;
    logger = new common_1.Logger(SessionMiddleware_1.name);
    constructor(sessionService) {
        this.sessionService = sessionService;
    }
    async use(req, res, next) {
        const sessionId = req.cookies?.['session_id'];
        if (!sessionId) {
            return next();
        }
        try {
            const sessionData = await this.sessionService.getSession(sessionId);
            if (!sessionData) {
                res.clearCookie('session_id');
                this.logger.debug(`Invalid session ID: ${sessionId}`);
                return next();
            }
            req.session = sessionData;
            req.sessionId = sessionId;
            await this.sessionService.refreshSession(sessionId);
            this.logger.debug(`Session validated and refreshed for user: ${sessionData.userId}`);
        }
        catch (error) {
            this.logger.error('Error processing session:', error);
            res.clearCookie('session_id');
        }
        next();
    }
};
exports.SessionMiddleware = SessionMiddleware;
exports.SessionMiddleware = SessionMiddleware = SessionMiddleware_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [session_service_1.SessionService])
], SessionMiddleware);
//# sourceMappingURL=session.middleware.js.map