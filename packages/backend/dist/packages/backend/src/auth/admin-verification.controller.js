"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminVerificationController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("./guards/jwt-auth.guard");
const admin_role_guard_1 = require("./guards/admin-role.guard");
const csrf_guard_1 = require("./guards/csrf.guard");
const verification_service_1 = require("./verification.service");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const verification_request_schema_1 = require("../schemas/verification-request.schema");
const user_schema_1 = require("../schemas/user.schema");
let AdminVerificationController = class AdminVerificationController {
    verificationService;
    verificationModel;
    userModel;
    constructor(verificationService, verificationModel, userModel) {
        this.verificationService = verificationService;
        this.verificationModel = verificationModel;
        this.userModel = userModel;
    }
    async listRequests(status, page = 1, limit = 50) {
        const filter = {};
        if (status && status !== 'all') {
            if (status === 'pending') {
                filter.status = { $in: ['pending', 'in_progress', verification_request_schema_1.VerificationStatus.PENDING, verification_request_schema_1.VerificationStatus.IN_PROGRESS] };
            }
            else if (status === 'approved') {
                filter.status = { $in: ['completed', verification_request_schema_1.VerificationStatus.COMPLETED] };
            }
            else if (status === 'rejected') {
                filter.status = { $in: ['failed', verification_request_schema_1.VerificationStatus.FAILED] };
            }
        }
        else {
        }
        const [requests, total] = await Promise.all([
            this.verificationModel
                .find(filter)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .populate('userId', 'email username profile')
                .lean(),
            this.verificationModel.countDocuments(filter),
        ]);
        const mapped = requests.map((r) => ({
            _id: r._id.toString(),
            userId: r.userId?._id?.toString() || r.userId?.toString(),
            instagramUsername: r.instagramUsername,
            code: r.verificationCode || '—',
            method: r.method,
            platform: r.platform || 'instagram',
            status: this.mapStatus(r.status),
            createdAt: r.createdAt,
            userEmail: r.userId?.email || '',
            userUsername: r.userId?.username || '',
            notes: r.failureReason,
            attempts: r.attempts,
        }));
        return { requests: mapped, total, page, limit };
    }
    async reviewRequest(id, body) {
        await this.verificationService.manualReview(id, body.approved, body.notes || (body.approved ? 'تایید توسط ادمین' : 'رد توسط ادمین'));
        return {
            success: true,
            message: body.approved ? 'درخواست تایید شد' : 'درخواست رد شد',
        };
    }
    async getStats() {
        const [pending, approved, rejected] = await Promise.all([
            this.verificationModel.countDocuments({
                status: { $in: ['pending', 'in_progress', verification_request_schema_1.VerificationStatus.PENDING, verification_request_schema_1.VerificationStatus.IN_PROGRESS] },
            }),
            this.verificationModel.countDocuments({ status: { $in: ['completed', verification_request_schema_1.VerificationStatus.COMPLETED] } }),
            this.verificationModel.countDocuments({ status: { $in: ['failed', verification_request_schema_1.VerificationStatus.FAILED] } }),
        ]);
        return { pending, approved, rejected, total: pending + approved + rejected };
    }
    mapStatus(dbStatus) {
        if (dbStatus === 'completed' || dbStatus === verification_request_schema_1.VerificationStatus.COMPLETED)
            return 'approved';
        if (dbStatus === 'failed' || dbStatus === verification_request_schema_1.VerificationStatus.FAILED)
            return 'rejected';
        return 'pending';
    }
};
exports.AdminVerificationController = AdminVerificationController;
tslib_1.__decorate([
    (0, common_1.Get)('pending'),
    tslib_1.__param(0, (0, common_1.Query)('status')),
    tslib_1.__param(1, (0, common_1.Query)('page', new common_1.DefaultValuePipe(1), common_1.ParseIntPipe)),
    tslib_1.__param(2, (0, common_1.Query)('limit', new common_1.DefaultValuePipe(50), common_1.ParseIntPipe)),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AdminVerificationController.prototype, "listRequests", null);
tslib_1.__decorate([
    (0, common_1.Post)(':id/review'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('id')),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AdminVerificationController.prototype, "reviewRequest", null);
tslib_1.__decorate([
    (0, common_1.Get)('stats'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], AdminVerificationController.prototype, "getStats", null);
exports.AdminVerificationController = AdminVerificationController = tslib_1.__decorate([
    (0, common_1.Controller)('admin/verification'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(verification_request_schema_1.VerificationRequest.name)),
    tslib_1.__param(2, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__metadata("design:paramtypes", [verification_service_1.VerificationService,
        mongoose_2.Model,
        mongoose_2.Model])
], AdminVerificationController);
//# sourceMappingURL=admin-verification.controller.js.map