"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiKeysController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const api_keys_service_1 = require("./api-keys.service");
const create_api_key_dto_1 = require("./dto/create-api-key.dto");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const feature_access_guard_1 = require("../subscription/guards/feature-access.guard");
let ApiKeysController = class ApiKeysController {
    apiKeysService;
    constructor(apiKeysService) {
        this.apiKeysService = apiKeysService;
    }
    async createApiKey(req, createApiKeyDto) {
        const userId = req.user._id.toString();
        const result = await this.apiKeysService.createApiKey(userId, createApiKeyDto.name);
        return {
            id: result.id,
            key: result.key,
            keyPrefix: result.keyPrefix,
            name: result.name,
            createdAt: result.createdAt,
            message: 'کلید API با موفقیت ایجاد شد. این کلید را در جای امنی ذخیره کنید — دیگر نمایش داده نخواهد شد.',
        };
    }
    async listApiKeys(req) {
        const userId = req.user._id.toString();
        const keys = await this.apiKeysService.listApiKeys(userId);
        return { apiKeys: keys };
    }
    async revokeApiKey(req, keyId) {
        const userId = req.user._id.toString();
        await this.apiKeysService.revokeApiKey(userId, keyId);
        return { message: 'کلید API با موفقیت لغو شد' };
    }
};
exports.ApiKeysController = ApiKeysController;
tslib_1.__decorate([
    (0, common_1.Post)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, create_api_key_dto_1.CreateApiKeyDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiKeysController.prototype, "createApiKey", null);
tslib_1.__decorate([
    (0, common_1.Get)(),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiKeysController.prototype, "listApiKeys", null);
tslib_1.__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiKeysController.prototype, "revokeApiKey", null);
exports.ApiKeysController = ApiKeysController = tslib_1.__decorate([
    (0, common_1.Controller)('api-keys'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, feature_access_guard_1.FeatureAccessGuard),
    (0, feature_access_guard_1.RequiresFeature)('apiAccess'),
    tslib_1.__metadata("design:paramtypes", [api_keys_service_1.ApiKeysService])
], ApiKeysController);
//# sourceMappingURL=api-keys.controller.js.map