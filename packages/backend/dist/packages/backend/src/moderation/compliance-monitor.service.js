"use strict";
var ComplianceMonitorService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ComplianceMonitorService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const safe_require_1 = require("../utils/safe-require");
const moderation_schema_1 = require("../schemas/moderation.schema");
let ComplianceMonitorService = class ComplianceMonitorService {
    static { ComplianceMonitorService_1 = this; }
    moderationModel;
    logger = new common_1.Logger(ComplianceMonitorService_1.name);
    static REVIEW_SLA_HOURS = 24;
    constructor(moderationModel) {
        this.moderationModel = moderationModel;
    }
    async checkSlaCompliance() {
        try {
            const overdue = await this.getOverdueItems();
            if (overdue.length > 0) {
                this.logger.warn(`SLA ALERT: ${overdue.length} flagged item(s) have been pending review for >24 hours. IDs: ${overdue.slice(0, 5).join(', ')}${overdue.length > 5 ? '...' : ''}`);
            }
            else {
                this.logger.debug('SLA check: all flagged items within 24-hour review window');
            }
        }
        catch (error) {
            this.logger.error('SLA compliance check failed', error?.message);
        }
    }
    async getMetrics() {
        const now = new Date();
        const slaDeadline = new Date(now.getTime() - ComplianceMonitorService_1.REVIEW_SLA_HOURS * 60 * 60 * 1000);
        const [totalFlagged, pendingReview, autoHidden, removed, approved, appealed, reviewedItems,] = await Promise.all([
            this.moderationModel.countDocuments({}),
            this.moderationModel.countDocuments({ status: moderation_schema_1.ModerationStatus.PENDING }),
            this.moderationModel.countDocuments({
                status: moderation_schema_1.ModerationStatus.PENDING,
                isHidden: true,
            }),
            this.moderationModel.countDocuments({ status: moderation_schema_1.ModerationStatus.REMOVED }),
            this.moderationModel.countDocuments({ status: moderation_schema_1.ModerationStatus.APPROVED }),
            this.moderationModel.countDocuments({ status: moderation_schema_1.ModerationStatus.APPEALED }),
            this.moderationModel
                .find({
                status: { $in: [moderation_schema_1.ModerationStatus.APPROVED, moderation_schema_1.ModerationStatus.REMOVED] },
                moderatedAt: { $exists: true },
                createdAt: { $exists: true },
            })
                .select('createdAt moderatedAt')
                .lean(),
        ]);
        let reviewedWithin24h = 0;
        let totalReviewTimeMs = 0;
        for (const item of reviewedItems) {
            if (!item.createdAt || !item.moderatedAt)
                continue;
            const reviewTimeMs = new Date(item.moderatedAt).getTime() - new Date(item.createdAt).getTime();
            totalReviewTimeMs += reviewTimeMs;
            const reviewTimeHours = reviewTimeMs / (1000 * 60 * 60);
            if (reviewTimeHours <= ComplianceMonitorService_1.REVIEW_SLA_HOURS) {
                reviewedWithin24h++;
            }
        }
        const avgReviewTimeHours = reviewedItems.length > 0
            ? totalReviewTimeMs / reviewedItems.length / (1000 * 60 * 60)
            : 0;
        const sla24hComplianceRate = reviewedItems.length > 0
            ? (reviewedWithin24h / reviewedItems.length) * 100
            : 100;
        return {
            totalFlagged,
            pendingReview,
            autoHidden,
            removed,
            approved,
            appealed,
            reviewedWithin24h,
            avgReviewTimeHours: Math.round(avgReviewTimeHours * 100) / 100,
            sla24hComplianceRate: Math.round(sla24hComplianceRate * 100) / 100,
            generatedAt: now,
        };
    }
    async getOverdueItems() {
        const deadline = new Date(Date.now() -
            ComplianceMonitorService_1.REVIEW_SLA_HOURS * 60 * 60 * 1000);
        const overdue = await this.moderationModel
            .find({
            status: moderation_schema_1.ModerationStatus.PENDING,
            createdAt: { $lt: deadline },
        })
            .select('_id')
            .lean();
        return overdue.map((r) => r._id.toString());
    }
    async getComplianceSummary() {
        const [metrics, overdue] = await Promise.all([
            this.getMetrics(),
            this.getOverdueItems(),
        ]);
        const isCompliant = overdue.length === 0;
        return {
            isCompliant,
            overdueCount: overdue.length,
            pendingCount: metrics.pendingReview,
            slaRate: metrics.sla24hComplianceRate,
            message: isCompliant
                ? 'تمامی محتوای گزارش‌شده در مهلت مقرر بررسی شده است'
                : `${overdue.length} مورد محتوا از مهلت ۲۴ ساعته بررسی گذشته است`,
        };
    }
};
exports.ComplianceMonitorService = ComplianceMonitorService;
tslib_1.__decorate([
    (0, safe_require_1.Cron)(safe_require_1.CronExpression.EVERY_HOUR),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], ComplianceMonitorService.prototype, "checkSlaCompliance", null);
exports.ComplianceMonitorService = ComplianceMonitorService = ComplianceMonitorService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(moderation_schema_1.ModerationRecord.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model])
], ComplianceMonitorService);
//# sourceMappingURL=compliance-monitor.service.js.map