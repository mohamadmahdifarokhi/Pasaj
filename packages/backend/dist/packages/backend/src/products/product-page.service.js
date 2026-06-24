"use strict";
var ProductPageService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductPageService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const product_page_schema_1 = require("../schemas/product-page.schema");
const product_schema_1 = require("../schemas/product.schema");
const content_schema_1 = require("../schemas/content.schema");
let ProductPageService = ProductPageService_1 = class ProductPageService {
    pageModel;
    productModel;
    contentModel;
    logger = new common_1.Logger(ProductPageService_1.name);
    constructor(pageModel, productModel, contentModel) {
        this.pageModel = pageModel;
        this.productModel = productModel;
        this.contentModel = contentModel;
    }
    async getPage(productId) {
        return this.pageModel.findOne({ productId: new mongoose_2.Types.ObjectId(productId) });
    }
    async upsertPage(userId, productId, data) {
        const product = await this.productModel.findOne({
            _id: new mongoose_2.Types.ObjectId(productId),
            userId: new mongoose_2.Types.ObjectId(userId),
        });
        if (!product)
            throw new common_1.NotFoundException('محصول یافت نشد');
        const existing = await this.pageModel.findOne({ productId: new mongoose_2.Types.ObjectId(productId) });
        if (existing) {
            Object.assign(existing, data);
            await existing.save();
            return existing;
        }
        return this.pageModel.create({
            productId: new mongoose_2.Types.ObjectId(productId),
            userId: new mongoose_2.Types.ObjectId(userId),
            ...data,
        });
    }
    async deletePage(userId, productId) {
        const page = await this.pageModel.findOne({ productId: new mongoose_2.Types.ObjectId(productId) });
        if (!page)
            throw new common_1.NotFoundException('صفحه محصول یافت نشد');
        if (page.userId.toString() !== userId)
            throw new common_1.ForbiddenException('دسترسی غیرمجاز');
        await page.deleteOne();
    }
    async getRelatedContent(productId, limit = 12) {
        return this.contentModel
            .find({
            'products.productId': new mongoose_2.Types.ObjectId(productId),
            status: 'ready',
            visibility: 'public',
        })
            .sort({ createdAt: -1 })
            .limit(limit)
            .populate('userId', 'username profile.displayName profile.avatar');
    }
    async getFullProductPage(productId) {
        const product = await this.productModel
            .findById(new mongoose_2.Types.ObjectId(productId))
            .populate('userId', 'username profile.displayName profile.avatar');
        if (!product)
            throw new common_1.NotFoundException('محصول یافت نشد');
        const [page, relatedContent] = await Promise.all([
            this.getPage(productId),
            this.getRelatedContent(productId),
        ]);
        return { product, page, relatedContent };
    }
};
exports.ProductPageService = ProductPageService;
exports.ProductPageService = ProductPageService = ProductPageService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(product_page_schema_1.ProductPage.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(product_schema_1.Product.name)),
    tslib_1.__param(2, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model])
], ProductPageService);
//# sourceMappingURL=product-page.service.js.map