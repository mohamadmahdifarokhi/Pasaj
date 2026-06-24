"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContentController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const content_service_1 = require("./content.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const csrf_guard_1 = require("../auth/guards/csrf.guard");
let ContentController = class ContentController {
    contentService;
    constructor(contentService) {
        this.contentService = contentService;
    }
    async getExploreContent(page, limit, category, type) {
        return this.contentService.getExploreContent({ page, limit: Math.min(limit, 50), category, type });
    }
    async getContentByUsername(username, page, limit, status, visibility) {
        const options = {
            page,
            limit,
            status,
            visibility,
        };
        return this.contentService.getContentByUsername(username, options);
    }
    async getContentById(id) {
        return this.contentService.getContentById(id);
    }
    async likeContent(id) {
        return this.contentService.incrementEngagement(id, 'likes');
    }
    async saveContent(id) {
        return this.contentService.incrementEngagement(id, 'saves');
    }
    async shareContent(id) {
        return this.contentService.incrementEngagement(id, 'shares');
    }
    async updateContent(id, req, body) {
        const userId = req.user.userId || req.user._id?.toString();
        const updated = await this.contentService.updateContent(id, userId, body);
        return { success: true, content: updated };
    }
    async deleteContent(id, req) {
        const userId = req.user.userId || req.user._id?.toString();
        await this.contentService.deleteContent(id, userId);
        return { success: true, message: 'محتوا حذف شد' };
    }
};
exports.ContentController = ContentController;
tslib_1.__decorate([
    (0, common_1.Get)('explore'),
    tslib_1.__param(0, (0, common_1.Query)('page', new common_1.DefaultValuePipe(1), common_1.ParseIntPipe)),
    tslib_1.__param(1, (0, common_1.Query)('limit', new common_1.DefaultValuePipe(21), common_1.ParseIntPipe)),
    tslib_1.__param(2, (0, common_1.Query)('category')),
    tslib_1.__param(3, (0, common_1.Query)('type')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Number, Number, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ContentController.prototype, "getExploreContent", null);
tslib_1.__decorate([
    (0, common_1.Get)('user/:username'),
    tslib_1.__param(0, (0, common_1.Param)('username')),
    tslib_1.__param(1, (0, common_1.Query)('page', new common_1.DefaultValuePipe(1), common_1.ParseIntPipe)),
    tslib_1.__param(2, (0, common_1.Query)('limit', new common_1.DefaultValuePipe(20), common_1.ParseIntPipe)),
    tslib_1.__param(3, (0, common_1.Query)('status')),
    tslib_1.__param(4, (0, common_1.Query)('visibility')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Number, Number, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ContentController.prototype, "getContentByUsername", null);
tslib_1.__decorate([
    (0, common_1.Get)(':id'),
    tslib_1.__param(0, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ContentController.prototype, "getContentById", null);
tslib_1.__decorate([
    (0, common_1.Post)(':id/like'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ContentController.prototype, "likeContent", null);
tslib_1.__decorate([
    (0, common_1.Post)(':id/save'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ContentController.prototype, "saveContent", null);
tslib_1.__decorate([
    (0, common_1.Post)(':id/share'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ContentController.prototype, "shareContent", null);
tslib_1.__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('id')),
    tslib_1.__param(1, (0, common_1.Request)()),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ContentController.prototype, "updateContent", null);
tslib_1.__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('id')),
    tslib_1.__param(1, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ContentController.prototype, "deleteContent", null);
exports.ContentController = ContentController = tslib_1.__decorate([
    (0, common_1.Controller)('content'),
    tslib_1.__metadata("design:paramtypes", [content_service_1.ContentService])
], ContentController);
//# sourceMappingURL=content.controller.js.map