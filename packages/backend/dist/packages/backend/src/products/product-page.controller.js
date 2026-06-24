"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductPageController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const product_page_service_1 = require("./product-page.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
let ProductPageController = class ProductPageController {
    productPageService;
    constructor(productPageService) {
        this.productPageService = productPageService;
    }
    async getPage(productId) {
        return this.productPageService.getFullProductPage(productId);
    }
    async upsertPage(productId, req, body) {
        return this.productPageService.upsertPage(req.user.userId, productId, body);
    }
    async deletePage(productId, req) {
        await this.productPageService.deletePage(req.user.userId, productId);
    }
    async getRelatedContent(productId) {
        return this.productPageService.getRelatedContent(productId);
    }
};
exports.ProductPageController = ProductPageController;
tslib_1.__decorate([
    (0, common_1.Get)(),
    tslib_1.__param(0, (0, common_1.Param)('productId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductPageController.prototype, "getPage", null);
tslib_1.__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Param)('productId')),
    tslib_1.__param(1, (0, common_1.Request)()),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductPageController.prototype, "upsertPage", null);
tslib_1.__decorate([
    (0, common_1.Delete)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    tslib_1.__param(0, (0, common_1.Param)('productId')),
    tslib_1.__param(1, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductPageController.prototype, "deletePage", null);
tslib_1.__decorate([
    (0, common_1.Get)('related-content'),
    tslib_1.__param(0, (0, common_1.Param)('productId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductPageController.prototype, "getRelatedContent", null);
exports.ProductPageController = ProductPageController = tslib_1.__decorate([
    (0, common_1.Controller)('products/:productId/page'),
    tslib_1.__metadata("design:paramtypes", [product_page_service_1.ProductPageService])
], ProductPageController);
//# sourceMappingURL=product-page.controller.js.map