"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("./guards/jwt-auth.guard");
const csrf_guard_1 = require("./guards/csrf.guard");
const verification_service_1 = require("./verification.service");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const verification_request_schema_1 = require("../schemas/verification-request.schema");
let AdminController = class AdminController {
    verificationService;
    verificationRequestModel;
    constructor(verificationService, verificationRequestModel) {
        this.verificationService = verificationService;
        this.verificationRequestModel = verificationRequestModel;
    }
    async getPendingVerifications(status, method, limit, skip) {
        const query = {};
        if (status) {
            if (status === 'pending') {
                query.status = { $in: ['pending', 'in_progress'] };
            }
            else if (status === 'approved') {
                query.status = 'completed';
            }
            else if (status === 'rejected') {
                query.status = 'failed';
            }
            else {
                query.status = status;
            }
        }
        if (method) {
            query.method = method;
        }
        const limitNum = limit ? parseInt(limit, 10) : 50;
        const skipNum = skip ? parseInt(skip, 10) : 0;
        const col = this.verificationRequestModel.collection;
        const [rawRequests, total] = await Promise.all([
            col.find(query).sort({ createdAt: -1 }).limit(limitNum).skip(skipNum).toArray(),
            col.countDocuments(query),
        ]);
        const userIds = rawRequests.map((r) => r.userId).filter(Boolean);
        const users = userIds.length > 0
            ? await this.verificationRequestModel.db.collection('users')
                .find({ _id: { $in: userIds } }, { projection: { email: 1, username: 1 } })
                .toArray()
            : [];
        const userMap = new Map(users.map((u) => [u._id.toString(), u]));
        return {
            requests: rawRequests.map((req) => {
                const user = userMap.get(req.userId?.toString());
                return {
                    _id: req._id.toString(),
                    id: req._id.toString(),
                    userId: req.userId?.toString(),
                    instagramUsername: req.instagramUsername,
                    code: req.verificationCode || '—',
                    method: req.method,
                    status: this.mapStatus(req.status),
                    createdAt: req.createdAt,
                    userEmail: user?.email || '',
                    userUsername: user?.username || '',
                    notes: req.failureReason,
                };
            }),
            total,
            limit: limitNum,
            skip: skipNum,
        };
    }
    mapStatus(dbStatus) {
        if (dbStatus === 'completed')
            return 'approved';
        if (dbStatus === 'failed')
            return 'rejected';
        return 'pending';
    }
    async getVerificationStats() {
        const [pending, approved, rejected] = await Promise.all([
            this.verificationRequestModel.countDocuments({ status: { $in: ['pending', 'in_progress'] } }),
            this.verificationRequestModel.countDocuments({ status: 'completed' }),
            this.verificationRequestModel.countDocuments({ status: 'failed' }),
        ]);
        return { pending, approved, rejected, total: pending + approved + rejected };
    }
    async getVerificationRequest(requestId) {
        const request = await this.verificationRequestModel
            .findById(requestId)
            .populate('userId', 'email username phone profile instagram')
            .exec();
        if (!request) {
            throw new common_1.BadRequestException('درخواست تأیید یافت نشد');
        }
        return {
            id: request._id.toString(),
            userId: request.userId,
            instagramUsername: request.instagramUsername,
            method: request.method,
            status: request.status,
            verificationCode: request.verificationCode,
            verificationUrl: request.verificationUrl,
            screenshotUrl: request.screenshotUrl,
            attempts: request.attempts,
            verifiedAt: request.verifiedAt,
            expiresAt: request.expiresAt,
            failureReason: request.failureReason,
            createdAt: request.createdAt,
            updatedAt: request.updatedAt,
            hoursSinceSubmission: request.createdAt
                ? (Date.now() - request.createdAt.getTime()) / (1000 * 60 * 60)
                : 0,
        };
    }
    async reviewVerification(requestId, body) {
        const { approved, notes } = body;
        if (typeof approved !== 'boolean') {
            throw new common_1.BadRequestException('وضعیت تأیید الزامی است');
        }
        if (!notes || notes.trim().length === 0) {
            body.notes = body.approved ? 'تایید توسط ادمین' : 'رد توسط ادمین';
        }
        await this.verificationService.manualReview(requestId, approved, notes);
        return {
            success: true,
            message: approved
                ? 'درخواست تأیید با موفقیت تأیید شد'
                : 'درخواست تأیید رد شد',
            approved,
        };
    }
};
exports.AdminController = AdminController;
tslib_1.__decorate([
    (0, common_1.Get)('pending'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Query)('status')),
    tslib_1.__param(1, (0, common_1.Query)('method')),
    tslib_1.__param(2, (0, common_1.Query)('limit')),
    tslib_1.__param(3, (0, common_1.Query)('skip')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], AdminController.prototype, "getPendingVerifications", null);
tslib_1.__decorate([
    (0, common_1.Get)('stats'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], AdminController.prototype, "getVerificationStats", null);
tslib_1.__decorate([
    (0, common_1.Get)(':requestId'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('requestId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], AdminController.prototype, "getVerificationRequest", null);
tslib_1.__decorate([
    (0, common_1.Post)(':requestId/review'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('requestId')),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AdminController.prototype, "reviewVerification", null);
exports.AdminController = AdminController = tslib_1.__decorate([
    (0, common_1.Controller)('admin/verification'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(verification_request_schema_1.VerificationRequest.name)),
    tslib_1.__metadata("design:paramtypes", [verification_service_1.VerificationService,
        mongoose_2.Model])
], AdminController);
//# sourceMappingURL=admin.controller.js.map