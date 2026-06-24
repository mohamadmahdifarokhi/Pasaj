"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModerationController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_role_guard_1 = require("../auth/guards/admin-role.guard");
const csrf_guard_1 = require("../auth/guards/csrf.guard");
const moderation_service_1 = require("./moderation.service");
const content_filter_service_1 = require("./content-filter.service");
const compliance_monitor_service_1 = require("./compliance-monitor.service");
const moderation_schema_1 = require("../schemas/moderation.schema");
let ModerationController = class ModerationController {
    moderationService;
    contentFilterService;
    complianceMonitorService;
    constructor(moderationService, contentFilterService, complianceMonitorService) {
        this.moderationService = moderationService;
        this.contentFilterService = contentFilterService;
        this.complianceMonitorService = complianceMonitorService;
    }
    async flagContent(contentId, body) {
        if (!body.reason || body.reason.trim().length === 0) {
            body.reason = 'محتوای نامناسب';
        }
        const dto = { reason: body.reason.trim() };
        const record = await this.moderationService.flagContent(contentId, dto);
        return {
            success: true,
            message: 'گزارش شما با موفقیت ثبت شد',
            flagCount: record.flagCount,
            isHidden: record.isHidden,
        };
    }
    async submitAppeal(contentId, body, req) {
        if (!body.appealText || body.appealText.trim().length === 0) {
            body.appealText = 'درخواست تجدیدنظر';
        }
        const dto = { appealText: body.appealText.trim() };
        const ownerId = req.user._id.toString();
        await this.moderationService.submitAppeal(contentId, ownerId, dto);
        return {
            success: true,
            message: 'درخواست تجدیدنظر شما با موفقیت ثبت شد',
        };
    }
    async listFlaggedContent(status, page, limit) {
        return this.moderationService.listFlaggedContent({ status, page, limit });
    }
    async getModerationStats() {
        return this.moderationService.getModerationStats();
    }
    async getModerationRecord(recordId) {
        return this.moderationService.getModerationRecord(recordId);
    }
    async moderateContent(recordId, body, req) {
        if (!body.action || !['approve', 'remove'].includes(body.action)) {
            throw new Error('عملیات نامعتبر است');
        }
        const dto = {
            action: body.action,
            reason: body.reason,
            notes: body.notes,
        };
        const adminId = req.user._id.toString();
        const record = await this.moderationService.moderateContent(recordId, adminId, dto);
        return {
            success: true,
            message: body.action === 'remove'
                ? 'محتوا با موفقیت حذف شد'
                : 'محتوا تأیید و بازگردانده شد',
            status: record.status,
        };
    }
    async resolveAppeal(recordId, body, req) {
        if (typeof body.approved !== 'boolean') {
            throw new Error('وضعیت تجدیدنظر الزامی است');
        }
        const adminId = req.user._id.toString();
        const record = await this.moderationService.resolveAppeal(recordId, adminId, body.approved, body.notes);
        return {
            success: true,
            message: body.approved
                ? 'تجدیدنظر تأیید شد و محتوا بازگردانده شد'
                : 'تجدیدنظر رد شد',
            status: record.status,
        };
    }
    async scanContent(contentId) {
        const result = await this.contentFilterService.scanContent(contentId);
        return result;
    }
    async checkText(body) {
        if (!body.text)
            throw new common_1.BadRequestException('متن الزامی است');
        return this.contentFilterService.checkText(body.text);
    }
    async getKeywords() {
        return { keywords: this.contentFilterService.getKeywords() };
    }
    async addKeyword(body) {
        if (!body.keyword?.trim())
            throw new common_1.BadRequestException('کلمه کلیدی الزامی است');
        this.contentFilterService.addKeyword(body.keyword.trim());
        return { message: 'کلمه کلیدی اضافه شد', keywords: this.contentFilterService.getKeywords() };
    }
    async removeKeyword(keyword) {
        this.contentFilterService.removeKeyword(keyword);
        return { message: 'کلمه کلیدی حذف شد', keywords: this.contentFilterService.getKeywords() };
    }
    async getComplianceMetrics() {
        return this.complianceMonitorService.getMetrics();
    }
    async getComplianceSummary() {
        return this.complianceMonitorService.getComplianceSummary();
    }
    async getOverdueItems() {
        const ids = await this.complianceMonitorService.getOverdueItems();
        return { overdue: ids, count: ids.length };
    }
};
exports.ModerationController = ModerationController;
tslib_1.__decorate([
    (0, common_1.Post)('flag/:contentId'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('contentId')),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "flagContent", null);
tslib_1.__decorate([
    (0, common_1.Post)('appeal/:contentId'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('contentId')),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__param(2, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "submitAppeal", null);
tslib_1.__decorate([
    (0, common_1.Get)('admin/flagged'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Query)('status')),
    tslib_1.__param(1, (0, common_1.Query)('page', new common_1.DefaultValuePipe(1), common_1.ParseIntPipe)),
    tslib_1.__param(2, (0, common_1.Query)('limit', new common_1.DefaultValuePipe(20), common_1.ParseIntPipe)),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Number, Number]),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "listFlaggedContent", null);
tslib_1.__decorate([
    (0, common_1.Get)('admin/stats'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "getModerationStats", null);
tslib_1.__decorate([
    (0, common_1.Get)('admin/:recordId'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('recordId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "getModerationRecord", null);
tslib_1.__decorate([
    (0, common_1.Post)('admin/:recordId/action'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard, csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('recordId')),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__param(2, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "moderateContent", null);
tslib_1.__decorate([
    (0, common_1.Post)('admin/:recordId/resolve-appeal'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard, csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('recordId')),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__param(2, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "resolveAppeal", null);
tslib_1.__decorate([
    (0, common_1.Post)('admin/filter/scan/:contentId'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('contentId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "scanContent", null);
tslib_1.__decorate([
    (0, common_1.Post)('admin/filter/check'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "checkText", null);
tslib_1.__decorate([
    (0, common_1.Get)('admin/filter/keywords'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "getKeywords", null);
tslib_1.__decorate([
    (0, common_1.Post)('admin/filter/keywords'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard, csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "addKeyword", null);
tslib_1.__decorate([
    (0, common_1.Delete)('admin/filter/keywords/:keyword'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard, csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('keyword')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "removeKeyword", null);
tslib_1.__decorate([
    (0, common_1.Get)('admin/compliance/metrics'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "getComplianceMetrics", null);
tslib_1.__decorate([
    (0, common_1.Get)('admin/compliance/summary'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "getComplianceSummary", null);
tslib_1.__decorate([
    (0, common_1.Get)('admin/compliance/overdue'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], ModerationController.prototype, "getOverdueItems", null);
exports.ModerationController = ModerationController = tslib_1.__decorate([
    (0, common_1.Controller)('moderation'),
    tslib_1.__metadata("design:paramtypes", [moderation_service_1.ModerationService,
        content_filter_service_1.ContentFilterService,
        compliance_monitor_service_1.ComplianceMonitorService])
], ModerationController);
//# sourceMappingURL=moderation.controller.js.map