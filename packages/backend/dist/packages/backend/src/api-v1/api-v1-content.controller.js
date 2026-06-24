"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiV1ContentController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const api_key_auth_guard_1 = require("../api-keys/api-key-auth.guard");
const content_service_1 = require("../content/content.service");
let ApiV1ContentController = class ApiV1ContentController {
    contentService;
    constructor(contentService) {
        this.contentService = contentService;
    }
    async listContent(req, page, limit, status, visibility) {
        const userId = req.apiUserId;
        const result = await this.contentService.getContentByUserId(userId, {
            page,
            limit: Math.min(limit, 100),
            status,
            visibility,
        });
        return {
            data: result.items.map((c) => ({
                id: c._id.toString(),
                type: c.type,
                title: c.title,
                description: c.description,
                status: c.status,
                visibility: c.visibility,
                tags: c.tags,
                category: c.category,
                media: c.media,
                analytics: c.analytics,
                createdAt: c.createdAt,
                updatedAt: c.updatedAt,
            })),
            pagination: {
                total: result.total,
                page: result.page,
                limit: result.limit,
                hasMore: result.hasMore,
            },
        };
    }
    async getContent(req, id) {
        const userId = req.apiUserId;
        const content = await this.contentService.getContentById(id);
        return {
            id: content._id.toString(),
            type: content.type,
            title: content.title,
            description: content.description,
            status: content.status,
            visibility: content.visibility,
            tags: content.tags,
            category: content.category,
            media: content.media,
            analytics: content.analytics,
            createdAt: content.createdAt,
            updatedAt: content.updatedAt,
        };
    }
    async updateContent(req, id, body) {
        const userId = req.apiUserId;
        const updated = await this.contentService.updateContent(id, userId, body);
        return {
            id: updated._id.toString(),
            title: updated.title,
            description: updated.description,
            tags: updated.tags,
            category: updated.category,
            visibility: updated.visibility,
            status: updated.status,
            updatedAt: updated.updatedAt,
        };
    }
    async deleteContent(req, id) {
        const userId = req.apiUserId;
        await this.contentService.deleteContent(id, userId);
    }
};
exports.ApiV1ContentController = ApiV1ContentController;
tslib_1.__decorate([
    (0, common_1.Get)(),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Query)('page', new common_1.DefaultValuePipe(1), common_1.ParseIntPipe)),
    tslib_1.__param(2, (0, common_1.Query)('limit', new common_1.DefaultValuePipe(20), common_1.ParseIntPipe)),
    tslib_1.__param(3, (0, common_1.Query)('status')),
    tslib_1.__param(4, (0, common_1.Query)('visibility')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Number, Number, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1ContentController.prototype, "listContent", null);
tslib_1.__decorate([
    (0, common_1.Get)(':id'),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1ContentController.prototype, "getContent", null);
tslib_1.__decorate([
    (0, common_1.Put)(':id'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1ContentController.prototype, "updateContent", null);
tslib_1.__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1ContentController.prototype, "deleteContent", null);
exports.ApiV1ContentController = ApiV1ContentController = tslib_1.__decorate([
    (0, common_1.Controller)('v1/content'),
    (0, common_1.UseGuards)(api_key_auth_guard_1.ApiKeyAuthGuard),
    tslib_1.__metadata("design:paramtypes", [content_service_1.ContentService])
], ApiV1ContentController);
//# sourceMappingURL=api-v1-content.controller.js.map