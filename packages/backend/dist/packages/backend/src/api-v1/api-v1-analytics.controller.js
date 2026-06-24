"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiV1AnalyticsController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const api_key_auth_guard_1 = require("../api-keys/api-key-auth.guard");
const analytics_service_1 = require("../analytics/analytics.service");
let ApiV1AnalyticsController = class ApiV1AnalyticsController {
    analyticsService;
    constructor(analyticsService) {
        this.analyticsService = analyticsService;
    }
    async getOverview(req, days = '30') {
        const userId = req.apiUserId;
        const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
        const [summary, trafficSources] = await Promise.all([
            this.analyticsService.getSummary(userId, daysNum),
            this.analyticsService.getTrafficSources(userId, daysNum),
        ]);
        return {
            period: { days: daysNum },
            summary,
            trafficSources,
        };
    }
    async getContentAnalytics(req, contentId, days = '30') {
        const userId = req.apiUserId;
        const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
        const topContent = await this.analyticsService.getTopContent(userId, daysNum, 100);
        const contentMetrics = topContent.find((c) => c.contentId === contentId);
        return {
            contentId,
            period: { days: daysNum },
            metrics: contentMetrics ?? {
                contentId,
                views: 0,
                uniqueViews: 0,
                productClicks: 0,
                shares: 0,
                saves: 0,
                ctr: 0,
            },
        };
    }
    async getProductAnalytics(req, productId, days = '30') {
        const userId = req.apiUserId;
        const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
        const summary = await this.analyticsService.getSummary(userId, daysNum);
        return {
            productId,
            period: { days: daysNum },
            metrics: {
                totalProductClicks: summary.productClicks,
                engagementRate: summary.engagementRate,
            },
        };
    }
    async getDailyAnalytics(req, days = '30') {
        const userId = req.apiUserId;
        const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
        const daily = await this.analyticsService.getDailyStats(userId, daysNum);
        return { period: { days: daysNum }, data: daily };
    }
};
exports.ApiV1AnalyticsController = ApiV1AnalyticsController;
tslib_1.__decorate([
    (0, common_1.Get)('overview'),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Query)('days')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1AnalyticsController.prototype, "getOverview", null);
tslib_1.__decorate([
    (0, common_1.Get)('content/:id'),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Query)('days')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1AnalyticsController.prototype, "getContentAnalytics", null);
tslib_1.__decorate([
    (0, common_1.Get)('product/:id'),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Query)('days')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1AnalyticsController.prototype, "getProductAnalytics", null);
tslib_1.__decorate([
    (0, common_1.Get)('daily'),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Query)('days')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1AnalyticsController.prototype, "getDailyAnalytics", null);
exports.ApiV1AnalyticsController = ApiV1AnalyticsController = tslib_1.__decorate([
    (0, common_1.Controller)('v1/analytics'),
    (0, common_1.UseGuards)(api_key_auth_guard_1.ApiKeyAuthGuard),
    tslib_1.__metadata("design:paramtypes", [analytics_service_1.AnalyticsService])
], ApiV1AnalyticsController);
//# sourceMappingURL=api-v1-analytics.controller.js.map