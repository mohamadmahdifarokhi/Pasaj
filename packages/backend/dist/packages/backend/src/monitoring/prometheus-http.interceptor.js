"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrometheusHttpInterceptor = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const operators_1 = require("rxjs/operators");
const prometheus_metrics_service_1 = require("./prometheus-metrics.service");
let PrometheusHttpInterceptor = class PrometheusHttpInterceptor {
    metricsService;
    constructor(metricsService) {
        this.metricsService = metricsService;
    }
    intercept(context, next) {
        const httpContext = context.switchToHttp();
        const request = httpContext.getRequest();
        const response = httpContext.getResponse();
        const startTime = process.hrtime.bigint();
        this.metricsService.activeConnections.inc();
        return next.handle().pipe((0, operators_1.tap)({
            next: () => {
                const durationNs = Number(process.hrtime.bigint() - startTime);
                const durationSeconds = durationNs / 1e9;
                const route = request.path || request.url;
                this.metricsService.recordHttpRequest(request.method, route, response.statusCode, durationSeconds);
                this.metricsService.activeConnections.dec();
            },
            error: () => {
                const durationNs = Number(process.hrtime.bigint() - startTime);
                const durationSeconds = durationNs / 1e9;
                const route = request.path || request.url;
                this.metricsService.recordHttpRequest(request.method, route, 500, durationSeconds);
                this.metricsService.activeConnections.dec();
            },
        }));
    }
};
exports.PrometheusHttpInterceptor = PrometheusHttpInterceptor;
exports.PrometheusHttpInterceptor = PrometheusHttpInterceptor = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [prometheus_metrics_service_1.PrometheusMetricsService])
], PrometheusHttpInterceptor);
//# sourceMappingURL=prometheus-http.interceptor.js.map