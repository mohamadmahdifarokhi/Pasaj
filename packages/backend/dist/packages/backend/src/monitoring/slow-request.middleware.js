"use strict";
var SlowRequestMiddleware_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SlowRequestMiddleware = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const monitoring_service_1 = require("./monitoring.service");
let SlowRequestMiddleware = SlowRequestMiddleware_1 = class SlowRequestMiddleware {
    logger = new common_1.Logger(SlowRequestMiddleware_1.name);
    use(req, res, next) {
        const startTime = Date.now();
        res.on('finish', () => {
            const duration = Date.now() - startTime;
            if (duration >= monitoring_service_1.SLOW_REQUEST_THRESHOLD_MS) {
                this.logger.warn(`[SLOW REQUEST] ${req.method} ${req.originalUrl} - ${duration}ms (status: ${res.statusCode})`);
            }
        });
        next();
    }
};
exports.SlowRequestMiddleware = SlowRequestMiddleware;
exports.SlowRequestMiddleware = SlowRequestMiddleware = SlowRequestMiddleware_1 = tslib_1.__decorate([
    (0, common_1.Injectable)()
], SlowRequestMiddleware);
//# sourceMappingURL=slow-request.middleware.js.map