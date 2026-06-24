"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MonitoringController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const monitoring_service_1 = require("./monitoring.service");
let MonitoringController = class MonitoringController {
    monitoringService;
    constructor(monitoringService) {
        this.monitoringService = monitoringService;
    }
    async getResponseTimes(endpoint, minutes) {
        const fromMinutes = minutes ? parseInt(minutes, 10) : 60;
        return this.monitoringService.getResponseTimeStats(endpoint, fromMinutes);
    }
    async getSummary() {
        return this.monitoringService.getEndpointSummary();
    }
    async getSystemMetrics() {
        return this.monitoringService.getSystemMetrics();
    }
    async getErrorRates(minutes) {
        const fromMinutes = minutes ? parseInt(minutes, 10) : 60;
        const stats = await this.monitoringService.getResponseTimeStats(undefined, fromMinutes);
        return stats
            .filter((s) => s.errorCount > 0)
            .map((s) => ({
            endpoint: s.endpoint,
            minuteBucket: s.minuteBucket,
            errorCount: s.errorCount,
            totalCount: s.count,
            errorRate: s.errorRate,
        }));
    }
    async getRequestCounts(minutes) {
        const fromMinutes = minutes ? parseInt(minutes, 10) : 60;
        const stats = await this.monitoringService.getResponseTimeStats(undefined, fromMinutes);
        return stats.map((s) => ({
            endpoint: s.endpoint,
            minuteBucket: s.minuteBucket,
            count: s.count,
            avgResponseTimeMs: s.avgMs,
        }));
    }
};
exports.MonitoringController = MonitoringController;
tslib_1.__decorate([
    (0, common_1.Get)('response-times'),
    tslib_1.__param(0, (0, common_1.Query)('endpoint')),
    tslib_1.__param(1, (0, common_1.Query)('minutes')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], MonitoringController.prototype, "getResponseTimes", null);
tslib_1.__decorate([
    (0, common_1.Get)('summary'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], MonitoringController.prototype, "getSummary", null);
tslib_1.__decorate([
    (0, common_1.Get)('system'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], MonitoringController.prototype, "getSystemMetrics", null);
tslib_1.__decorate([
    (0, common_1.Get)('error-rates'),
    tslib_1.__param(0, (0, common_1.Query)('minutes')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], MonitoringController.prototype, "getErrorRates", null);
tslib_1.__decorate([
    (0, common_1.Get)('request-counts'),
    tslib_1.__param(0, (0, common_1.Query)('minutes')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], MonitoringController.prototype, "getRequestCounts", null);
exports.MonitoringController = MonitoringController = tslib_1.__decorate([
    (0, common_1.Controller)('monitoring'),
    tslib_1.__metadata("design:paramtypes", [monitoring_service_1.MonitoringService])
], MonitoringController);
//# sourceMappingURL=monitoring.controller.js.map