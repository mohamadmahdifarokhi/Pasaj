"use strict";
var ResponseTimeInterceptor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ResponseTimeInterceptor = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const operators_1 = require("rxjs/operators");
const monitoring_service_1 = require("./monitoring.service");
let ResponseTimeInterceptor = ResponseTimeInterceptor_1 = class ResponseTimeInterceptor {
    monitoringService;
    logger = new common_1.Logger(ResponseTimeInterceptor_1.name);
    constructor(monitoringService) {
        this.monitoringService = monitoringService;
    }
    intercept(context, next) {
        const startTime = Date.now();
        const httpContext = context.switchToHttp();
        const request = httpContext.getRequest();
        const response = httpContext.getResponse();
        const method = request.method;
        const path = request.path || request.url;
        return next.handle().pipe((0, operators_1.tap)({
            next: () => {
                const responseTimeMs = Date.now() - startTime;
                const statusCode = response.statusCode;
                if (responseTimeMs >= monitoring_service_1.SLOW_REQUEST_THRESHOLD_MS) {
                    this.logger.warn(`Slow request detected: ${method} ${path} took ${responseTimeMs}ms (status: ${statusCode})`);
                }
                this.monitoringService
                    .recordResponseTime(method, path, responseTimeMs, statusCode)
                    .catch((err) => {
                    this.logger.error('Failed to record response time', err);
                });
            },
            error: (err) => {
                const responseTimeMs = Date.now() - startTime;
                this.monitoringService
                    .recordResponseTime(method, path, responseTimeMs, 500)
                    .catch((recordErr) => {
                    this.logger.error('Failed to record error response time', recordErr);
                });
            },
        }));
    }
};
exports.ResponseTimeInterceptor = ResponseTimeInterceptor;
exports.ResponseTimeInterceptor = ResponseTimeInterceptor = ResponseTimeInterceptor_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [monitoring_service_1.MonitoringService])
], ResponseTimeInterceptor);
//# sourceMappingURL=response-time.interceptor.js.map