"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductSchema = exports.Product = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let Product = class Product {
    userId;
    name;
    description;
    price;
    currency;
    compareAtPrice;
    images;
    variants;
    inventory;
    category;
    tags;
    sku;
    barcode;
    weight;
    dimensions;
    linkedContent;
    externalLinks;
    purchaseLinks;
    status;
    seo;
    analytics;
};
exports.Product = Product;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], Product.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, minlength: 1, maxlength: 200 }),
    tslib_1.__metadata("design:type", String)
], Product.prototype, "name", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], Product.prototype, "description", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, min: 0 }),
    tslib_1.__metadata("design:type", Number)
], Product.prototype, "price", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['IRR', 'USD'], default: 'IRR' }),
    tslib_1.__metadata("design:type", String)
], Product.prototype, "currency", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ min: 0 }),
    tslib_1.__metadata("design:type", Number)
], Product.prototype, "compareAtPrice", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    tslib_1.__metadata("design:type", Array)
], Product.prototype, "images", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: [
            {
                id: { type: String, required: true },
                name: { type: String, required: true },
                options: { type: Map, of: String },
                price: { type: Number },
                sku: { type: String },
                inventory: { type: Number },
                image: { type: String },
            },
        ],
        default: [],
    }),
    tslib_1.__metadata("design:type", Array)
], Product.prototype, "variants", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            tracked: { type: Boolean, default: false },
            quantity: { type: Number },
            lowStockThreshold: { type: Number },
            allowBackorder: { type: Boolean, default: false },
        },
        default: { tracked: false, allowBackorder: false },
    }),
    tslib_1.__metadata("design:type", Object)
], Product.prototype, "inventory", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], Product.prototype, "category", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    tslib_1.__metadata("design:type", Array)
], Product.prototype, "tags", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], Product.prototype, "sku", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], Product.prototype, "barcode", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ min: 0 }),
    tslib_1.__metadata("design:type", Number)
], Product.prototype, "weight", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            length: { type: Number, required: true },
            width: { type: Number, required: true },
            height: { type: Number, required: true },
            unit: { type: String, enum: ['cm', 'in'], default: 'cm' },
        },
    }),
    tslib_1.__metadata("design:type", Object)
], Product.prototype, "dimensions", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [{ type: mongoose_2.Types.ObjectId, ref: 'Content' }], default: [] }),
    tslib_1.__metadata("design:type", Array)
], Product.prototype, "linkedContent", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: [
            {
                type: { type: String, enum: ['website', 'instagram', 'telegram', 'whatsapp'], required: true },
                url: { type: String, required: true },
            },
        ],
        default: [],
    }),
    tslib_1.__metadata("design:type", Array)
], Product.prototype, "externalLinks", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: [
            {
                label: { type: String, required: true },
                url: { type: String, required: true },
                platform: { type: String, enum: ['digikala', 'torob', 'basalam', 'website', 'other'], default: 'other' },
            },
        ],
        default: [],
    }),
    tslib_1.__metadata("design:type", Array)
], Product.prototype, "purchaseLinks", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['active', 'draft', 'archived'], default: 'draft' }),
    tslib_1.__metadata("design:type", String)
], Product.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            title: { type: String },
            description: { type: String },
            keywords: { type: [String] },
        },
    }),
    tslib_1.__metadata("design:type", Object)
], Product.prototype, "seo", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            views: { type: Number, default: 0 },
            clicks: { type: Number, default: 0 },
            conversionRate: { type: Number, default: 0 },
        },
        default: { views: 0, clicks: 0, conversionRate: 0 },
    }),
    tslib_1.__metadata("design:type", Object)
], Product.prototype, "analytics", void 0);
exports.Product = Product = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'products', timestamps: true })
], Product);
exports.ProductSchema = mongoose_1.SchemaFactory.createForClass(Product);
exports.ProductSchema.index({ userId: 1 });
exports.ProductSchema.index({ status: 1 });
exports.ProductSchema.index({ category: 1 });
exports.ProductSchema.index({ userId: 1, status: 1 });
exports.ProductSchema.index({ tags: 1 });
//# sourceMappingURL=product.schema.js.map