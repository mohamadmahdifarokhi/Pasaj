"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductPageSchema = exports.ProductPage = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let ProductPage = class ProductPage {
    productId;
    userId;
    body;
    specs;
    faqs;
    images;
    seo;
    status;
    createdAt;
    updatedAt;
};
exports.ProductPage = ProductPage;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Product', required: true, unique: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ProductPage.prototype, "productId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ProductPage.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: '' }),
    tslib_1.__metadata("design:type", String)
], ProductPage.prototype, "body", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: [{ key: String, value: String }],
        default: [],
    }),
    tslib_1.__metadata("design:type", Array)
], ProductPage.prototype, "specs", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: [{ question: String, answer: String }],
        default: [],
    }),
    tslib_1.__metadata("design:type", Array)
], ProductPage.prototype, "faqs", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    tslib_1.__metadata("design:type", Array)
], ProductPage.prototype, "images", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            title: String,
            description: String,
            keywords: [String],
        },
        default: {},
    }),
    tslib_1.__metadata("design:type", Object)
], ProductPage.prototype, "seo", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['draft', 'published'], default: 'draft' }),
    tslib_1.__metadata("design:type", String)
], ProductPage.prototype, "status", void 0);
exports.ProductPage = ProductPage = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'product_pages', timestamps: true })
], ProductPage);
exports.ProductPageSchema = mongoose_1.SchemaFactory.createForClass(ProductPage);
exports.ProductPageSchema.index({ productId: 1 }, { unique: true });
exports.ProductPageSchema.index({ userId: 1 });
//# sourceMappingURL=product-page.schema.js.map