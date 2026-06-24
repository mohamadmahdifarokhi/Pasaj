"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiV1ProductsController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const api_key_auth_guard_1 = require("../api-keys/api-key-auth.guard");
const products_service_1 = require("../products/products.service");
let ApiV1ProductsController = class ApiV1ProductsController {
    productsService;
    constructor(productsService) {
        this.productsService = productsService;
    }
    async listProducts(req, page, limit, status) {
        const userId = req.apiUserId;
        const result = await this.productsService.findAll(userId, page, Math.min(limit, 100), status);
        return {
            data: result.products.map((p) => ({
                id: p._id.toString(),
                name: p.name,
                description: p.description,
                price: p.price,
                currency: p.currency,
                category: p.category,
                tags: p.tags,
                status: p.status,
                inventory: p.inventory,
                externalLinks: p.externalLinks,
                seo: p.seo,
                images: p.images,
                createdAt: p.createdAt,
                updatedAt: p.updatedAt,
            })),
            pagination: {
                total: result.total,
                page: result.page,
                totalPages: result.totalPages,
            },
        };
    }
    async getProduct(req, id) {
        const userId = req.apiUserId;
        const product = await this.productsService.findOne(id, userId);
        return {
            id: product._id.toString(),
            name: product.name,
            description: product.description,
            price: product.price,
            currency: product.currency,
            category: product.category,
            tags: product.tags,
            status: product.status,
            inventory: product.inventory,
            externalLinks: product.externalLinks,
            seo: product.seo,
            images: product.images,
            variants: product.variants,
            createdAt: product.createdAt,
            updatedAt: product.updatedAt,
        };
    }
    async createProduct(req, body) {
        const userId = req.apiUserId;
        const product = await this.productsService.create(userId, body);
        return {
            id: product._id.toString(),
            name: product.name,
            status: product.status,
            createdAt: product.createdAt,
        };
    }
    async updateProduct(req, id, body) {
        const userId = req.apiUserId;
        const product = await this.productsService.update(id, userId, body);
        return {
            id: product._id.toString(),
            name: product.name,
            status: product.status,
            updatedAt: product.updatedAt,
        };
    }
    async deleteProduct(req, id) {
        const userId = req.apiUserId;
        await this.productsService.remove(id, userId);
    }
    async linkProductToContent(req, id, body) {
        const userId = req.apiUserId;
        const result = await this.productsService.linkToContent(id, userId, {
            contentId: body.contentId,
            timestamp: body.timestamp,
            position: body.position,
        });
        return {
            productId: id,
            contentId: body.contentId,
            linked: true,
        };
    }
};
exports.ApiV1ProductsController = ApiV1ProductsController;
tslib_1.__decorate([
    (0, common_1.Get)(),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Query)('page', new common_1.DefaultValuePipe(1), common_1.ParseIntPipe)),
    tslib_1.__param(2, (0, common_1.Query)('limit', new common_1.DefaultValuePipe(20), common_1.ParseIntPipe)),
    tslib_1.__param(3, (0, common_1.Query)('status')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Number, Number, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1ProductsController.prototype, "listProducts", null);
tslib_1.__decorate([
    (0, common_1.Get)(':id'),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1ProductsController.prototype, "getProduct", null);
tslib_1.__decorate([
    (0, common_1.Post)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1ProductsController.prototype, "createProduct", null);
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
], ApiV1ProductsController.prototype, "updateProduct", null);
tslib_1.__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1ProductsController.prototype, "deleteProduct", null);
tslib_1.__decorate([
    (0, common_1.Post)(':id/link'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ApiV1ProductsController.prototype, "linkProductToContent", null);
exports.ApiV1ProductsController = ApiV1ProductsController = tslib_1.__decorate([
    (0, common_1.Controller)('v1/products'),
    (0, common_1.UseGuards)(api_key_auth_guard_1.ApiKeyAuthGuard),
    tslib_1.__metadata("design:paramtypes", [products_service_1.ProductsService])
], ApiV1ProductsController);
//# sourceMappingURL=api-v1-products.controller.js.map