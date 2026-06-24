"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalyticsController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const analytics_service_1 = require("./analytics.service");
let AnalyticsController = class AnalyticsController {
    analyticsService;
    constructor(analyticsService) {
        this.analyticsService = analyticsService;
    }
    async track(body, req) {
        const extractedMetadata = this.analyticsService.extractMetadata(req);
        const metadata = {
            ...extractedMetadata,
            ...(body.metadata ?? {}),
            ipAddress: body.metadata?.ipAddress ?? extractedMetadata.ipAddress,
            userAgent: body.metadata?.userAgent ?? extractedMetadata.userAgent,
            device: body.metadata?.device ?? extractedMetadata.device,
        };
        await this.analyticsService.track({
            type: body.type,
            userId: body.userId,
            contentId: body.contentId,
            productId: body.productId,
            sessionId: body.sessionId,
            metadata,
        });
        return { ok: true };
    }
    async getSummary(userId, days = '30') {
        const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
        return this.analyticsService.getSummary(userId, daysNum);
    }
    async getDailyStats(userId, days = '30') {
        const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
        return this.analyticsService.getDailyStats(userId, daysNum);
    }
    async getTopContent(userId, days = '30', limit = '10') {
        const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
        const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 50);
        return this.analyticsService.getTopContent(userId, daysNum, limitNum);
    }
    async getTrafficSources(userId, days = '30') {
        const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
        return this.analyticsService.getTrafficSources(userId, daysNum);
    }
    async getGeoDistribution(userId, days = '30') {
        const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
        return this.analyticsService.getGeoDistribution(userId, daysNum);
    }
    async exportCsv(userId, from, to, res) {
        const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const toDate = to ? new Date(to) : new Date();
        const csv = await this.analyticsService.exportCsv(userId, fromDate, toDate);
        res
            .status(common_1.HttpStatus.OK)
            .set({
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="analytics-${userId}-${fromDate.toISOString().slice(0, 10)}.csv"`,
        })
            .send(csv);
    }
};
exports.AnalyticsController = AnalyticsController;
tslib_1.__decorate([
    (0, common_1.Post)('track'),
    (0, common_1.HttpCode)(common_1.HttpStatus.ACCEPTED),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__param(1, (0, common_1.Req)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AnalyticsController.prototype, "track", null);
tslib_1.__decorate([
    (0, common_1.Get)(':userId/summary'),
    tslib_1.__param(0, (0, common_1.Param)('userId')),
    tslib_1.__param(1, (0, common_1.Query)('days')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getSummary", null);
tslib_1.__decorate([
    (0, common_1.Get)(':userId/daily'),
    tslib_1.__param(0, (0, common_1.Param)('userId')),
    tslib_1.__param(1, (0, common_1.Query)('days')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getDailyStats", null);
tslib_1.__decorate([
    (0, common_1.Get)(':userId/top-content'),
    tslib_1.__param(0, (0, common_1.Param)('userId')),
    tslib_1.__param(1, (0, common_1.Query)('days')),
    tslib_1.__param(2, (0, common_1.Query)('limit')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getTopContent", null);
tslib_1.__decorate([
    (0, common_1.Get)(':userId/traffic-sources'),
    tslib_1.__param(0, (0, common_1.Param)('userId')),
    tslib_1.__param(1, (0, common_1.Query)('days')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getTrafficSources", null);
tslib_1.__decorate([
    (0, common_1.Get)(':userId/geo'),
    tslib_1.__param(0, (0, common_1.Param)('userId')),
    tslib_1.__param(1, (0, common_1.Query)('days')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getGeoDistribution", null);
tslib_1.__decorate([
    (0, common_1.Get)(':userId/export'),
    tslib_1.__param(0, (0, common_1.Param)('userId')),
    tslib_1.__param(1, (0, common_1.Query)('from')),
    tslib_1.__param(2, (0, common_1.Query)('to')),
    tslib_1.__param(3, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AnalyticsController.prototype, "exportCsv", null);
exports.AnalyticsController = AnalyticsController = tslib_1.__decorate([
    (0, common_1.Controller)('analytics'),
    tslib_1.__metadata("design:paramtypes", [analytics_service_1.AnalyticsService])
], AnalyticsController);
//# sourceMappingURL=analytics.controller.js.map