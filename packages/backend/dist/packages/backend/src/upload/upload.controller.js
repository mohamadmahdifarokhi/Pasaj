"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UploadController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const upload_service_1 = require("./upload.service");
const dto_1 = require("./dto");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const storage_quota_guard_1 = require("../subscription/guards/storage-quota.guard");
const file_upload_security_service_1 = require("./file-upload-security.service");
const upload_security_interceptor_1 = require("./upload-security.interceptor");
let UploadController = class UploadController {
    uploadService;
    fileUploadSecurityService;
    constructor(uploadService, fileUploadSecurityService) {
        this.uploadService = uploadService;
        this.fileUploadSecurityService = fileUploadSecurityService;
    }
    async initiateUpload(req, dto) {
        const userId = req.user.userId;
        return await this.uploadService.initiateUpload(userId, dto);
    }
    async getSessionStatus(sessionId) {
        const session = await this.uploadService.getSession(sessionId);
        if (!session) {
            throw new common_1.BadRequestException('Upload session not found');
        }
        const progress = session.totalChunks > 0
            ? Math.round((session.uploadedChunks.length / session.totalChunks) * 100)
            : 0;
        return {
            sessionId: session._id.toString(),
            fileName: session.fileName,
            fileSize: session.fileSize,
            mimeType: session.mimeType,
            contentType: session.contentType,
            totalChunks: session.totalChunks,
            uploadedChunks: session.uploadedChunks,
            status: session.status,
            progress,
            expiresAt: session.expiresAt,
            createdAt: session.createdAt,
            updatedAt: session.updatedAt,
        };
    }
    async resumeUpload(req, sessionId) {
        const userId = req.user.userId;
        return await this.uploadService.resumeUpload(sessionId, userId);
    }
    async cancelSession(req, sessionId) {
        const userId = req.user.userId;
        await this.uploadService.cancelSession(sessionId, userId);
        return {
            message: 'Upload session cancelled successfully',
            sessionId,
        };
    }
    async uploadChunk(req, sessionId, chunkIndex, file) {
        if (!file) {
            throw new common_1.BadRequestException('No chunk data provided');
        }
        const userId = req.user.userId;
        if (chunkIndex === 0) {
            const session = await this.uploadService.getSession(sessionId);
            if (session) {
                const securityResult = await this.fileUploadSecurityService.performFullSecurityScan(file.buffer, session.fileName, session.mimeType, file.buffer.length, 'free', userId);
                if (!securityResult.valid) {
                    throw new common_1.BadRequestException(`File security validation failed: ${securityResult.error}`);
                }
            }
        }
        const result = await this.uploadService.uploadChunk(sessionId, chunkIndex, file.buffer, userId);
        return result;
    }
    async completeUpload(req, sessionId) {
        const userId = req.user.userId;
        const result = await this.uploadService.completeUpload(sessionId, userId);
        return {
            message: 'Upload completed successfully',
            ...result,
        };
    }
    async initiateBatchUpload(req, dto) {
        const userId = req.user.userId;
        return await this.uploadService.initiateBatchUpload(userId, dto);
    }
    async getBatchUploadStatus(req, batchId) {
        const userId = req.user.userId;
        return await this.uploadService.getBatchUploadStatus(batchId, userId);
    }
    async cancelBatchUpload(req, batchId) {
        const userId = req.user.userId;
        await this.uploadService.cancelBatchUpload(batchId, userId);
        return {
            message: 'Batch upload cancelled successfully',
            batchId,
        };
    }
};
exports.UploadController = UploadController;
tslib_1.__decorate([
    (0, common_1.Post)('initiate'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UseGuards)(storage_quota_guard_1.StorageQuotaGuard),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, dto_1.InitiateUploadDto]),
    tslib_1.__metadata("design:returntype", Promise)
], UploadController.prototype, "initiateUpload", null);
tslib_1.__decorate([
    (0, common_1.Get)('session/:sessionId'),
    tslib_1.__param(0, (0, common_1.Param)('sessionId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], UploadController.prototype, "getSessionStatus", null);
tslib_1.__decorate([
    (0, common_1.Get)('resume/:sessionId'),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Param)('sessionId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], UploadController.prototype, "resumeUpload", null);
tslib_1.__decorate([
    (0, common_1.Post)('session/:sessionId/cancel'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Param)('sessionId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], UploadController.prototype, "cancelSession", null);
tslib_1.__decorate([
    (0, common_1.Post)('chunk/:sessionId/:chunkIndex'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('chunk')),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Param)('sessionId')),
    tslib_1.__param(2, (0, common_1.Param)('chunkIndex', common_1.ParseIntPipe)),
    tslib_1.__param(3, (0, common_1.UploadedFile)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, Number, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], UploadController.prototype, "uploadChunk", null);
tslib_1.__decorate([
    (0, common_1.Post)('complete/:sessionId'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Param)('sessionId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], UploadController.prototype, "completeUpload", null);
tslib_1.__decorate([
    (0, common_1.Post)('batch/initiate'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UseGuards)(storage_quota_guard_1.StorageQuotaGuard),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, dto_1.InitiateBatchUploadDto]),
    tslib_1.__metadata("design:returntype", Promise)
], UploadController.prototype, "initiateBatchUpload", null);
tslib_1.__decorate([
    (0, common_1.Get)('batch/:batchId'),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Param)('batchId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], UploadController.prototype, "getBatchUploadStatus", null);
tslib_1.__decorate([
    (0, common_1.Post)('batch/:batchId/cancel'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Param)('batchId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], UploadController.prototype, "cancelBatchUpload", null);
exports.UploadController = UploadController = tslib_1.__decorate([
    (0, common_1.Controller)('upload'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.UseInterceptors)(upload_security_interceptor_1.UploadSecurityInterceptor),
    tslib_1.__metadata("design:paramtypes", [upload_service_1.UploadService,
        file_upload_security_service_1.FileUploadSecurityService])
], UploadController);
//# sourceMappingURL=upload.controller.js.map