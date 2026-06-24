"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetricsController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const prometheus_metrics_service_1 = require("./prometheus-metrics.service");
let MetricsController = class MetricsController {
    prometheusMetrics;
    constructor(prometheusMetrics) {
        this.prometheusMetrics = prometheusMetrics;
    }
    async getMetrics(res) {
        const metrics = await this.prometheusMetrics.getMetrics();
        res.set('Content-Type', this.prometheusMetrics.getContentType());
        res.end(metrics);
    }
};
exports.MetricsController = MetricsController;
tslib_1.__decorate([
    (0, common_1.Get)(),
    tslib_1.__param(0, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], MetricsController.prototype, "getMetrics", null);
exports.MetricsController = MetricsController = tslib_1.__decorate([
    (0, common_1.Controller)('metrics'),
    tslib_1.__metadata("design:paramtypes", [prometheus_metrics_service_1.PrometheusMetricsService])
], MetricsController);
//# sourceMappingURL=metrics.controller.js.map