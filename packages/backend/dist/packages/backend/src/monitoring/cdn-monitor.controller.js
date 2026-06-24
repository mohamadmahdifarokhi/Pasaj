"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CdnMonitorController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const cdn_monitor_service_1 = require("./cdn-monitor.service");
let CdnMonitorController = class CdnMonitorController {
    cdnMonitorService;
    constructor(cdnMonitorService) {
        this.cdnMonitorService = cdnMonitorService;
    }
    async getCdnStats(provider) {
        const validProvider = this.validateProvider(provider);
        return this.cdnMonitorService.getCdnStats(validProvider);
    }
    async getCdnHistory(provider, minutes) {
        const validProvider = this.validateProvider(provider) || 'arvancloud';
        const fromMinutes = minutes ? parseInt(minutes, 10) : 60;
        return this.cdnMonitorService.getCdnHistory(validProvider, fromMinutes);
    }
    async getBandwidthSummary(provider, hours) {
        const validProvider = this.validateProvider(provider) || 'arvancloud';
        const fromHours = hours ? parseInt(hours, 10) : 24;
        return this.cdnMonitorService.getBandwidthSummary(validProvider, fromHours);
    }
    validateProvider(provider) {
        if (!provider)
            return undefined;
        if (provider === 'arvancloud' || provider === 'bunnynet') {
            return provider;
        }
        return undefined;
    }
};
exports.CdnMonitorController = CdnMonitorController;
tslib_1.__decorate([
    (0, common_1.Get)('stats'),
    tslib_1.__param(0, (0, common_1.Query)('provider')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], CdnMonitorController.prototype, "getCdnStats", null);
tslib_1.__decorate([
    (0, common_1.Get)('history'),
    tslib_1.__param(0, (0, common_1.Query)('provider')),
    tslib_1.__param(1, (0, common_1.Query)('minutes')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], CdnMonitorController.prototype, "getCdnHistory", null);
tslib_1.__decorate([
    (0, common_1.Get)('bandwidth'),
    tslib_1.__param(0, (0, common_1.Query)('provider')),
    tslib_1.__param(1, (0, common_1.Query)('hours')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], CdnMonitorController.prototype, "getBandwidthSummary", null);
exports.CdnMonitorController = CdnMonitorController = tslib_1.__decorate([
    (0, common_1.Controller)('monitoring/cdn'),
    tslib_1.__metadata("design:paramtypes", [cdn_monitor_service_1.CdnMonitorService])
], CdnMonitorController);
//# sourceMappingURL=cdn-monitor.controller.js.map