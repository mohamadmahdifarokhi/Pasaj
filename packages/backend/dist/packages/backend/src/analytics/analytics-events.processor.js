"use strict";
var AnalyticsEventsProcessor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalyticsEventsProcessor = void 0;
const tslib_1 = require("tslib");
const bull_1 = require("@nestjs/bull");
const common_1 = require("@nestjs/common");
const analytics_service_1 = require("./analytics.service");
let AnalyticsEventsProcessor = AnalyticsEventsProcessor_1 = class AnalyticsEventsProcessor {
    analyticsService;
    logger = new common_1.Logger(AnalyticsEventsProcessor_1.name);
    constructor(analyticsService) {
        this.analyticsService = analyticsService;
    }
    async handleTrack(job) {
        try {
            await this.analyticsService.persistEvent(job.data);
            this.logger.debug(`Persisted ${job.data.type} event for user ${job.data.userId}`);
        }
        catch (error) {
            this.logger.error(`Failed to persist analytics event`, error);
            throw error;
        }
    }
};
exports.AnalyticsEventsProcessor = AnalyticsEventsProcessor;
tslib_1.__decorate([
    (0, bull_1.Process)('track'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AnalyticsEventsProcessor.prototype, "handleTrack", null);
exports.AnalyticsEventsProcessor = AnalyticsEventsProcessor = AnalyticsEventsProcessor_1 = tslib_1.__decorate([
    (0, bull_1.Processor)('analytics-events'),
    tslib_1.__metadata("design:paramtypes", [analytics_service_1.AnalyticsService])
], AnalyticsEventsProcessor);
//# sourceMappingURL=analytics-events.processor.js.map