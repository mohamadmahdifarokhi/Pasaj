"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorefrontSchema = exports.Storefront = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let Storefront = class Storefront {
    userId;
    slug;
    customDomain;
    theme;
    branding;
    seo;
    socialLinks;
    settings;
    analytics;
};
exports.Storefront = Storefront;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, unique: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], Storefront.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true, lowercase: true, trim: true }),
    tslib_1.__metadata("design:type", String)
], Storefront.prototype, "slug", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            domain: { type: String, required: true },
            verified: { type: Boolean, default: false },
            sslEnabled: { type: Boolean, default: false },
            verificationToken: { type: String },
        },
    }),
    tslib_1.__metadata("design:type", Object)
], Storefront.prototype, "customDomain", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            primaryColor: { type: String, default: '#3B82F6' },
            secondaryColor: { type: String, default: '#10B981' },
            backgroundColor: { type: String, default: '#FFFFFF' },
            textColor: { type: String, default: '#1F2937' },
            fontFamily: { type: String, default: 'Vazir' },
            layout: { type: String, enum: ['grid', 'masonry', 'list'], default: 'grid' },
            gridColumns: { type: Number, enum: [2, 3, 4], default: 3 },
        },
        required: true,
    }),
    tslib_1.__metadata("design:type", Object)
], Storefront.prototype, "theme", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            logo: { type: String },
            coverImage: { type: String },
            favicon: { type: String },
            customFont: { type: String },
            brandPrimaryColor: { type: String },
            brandSecondaryColor: { type: String },
            showPoweredBy: { type: Boolean, default: true },
        },
        default: { showPoweredBy: true },
    }),
    tslib_1.__metadata("design:type", Object)
], Storefront.prototype, "branding", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            title: { type: String, required: true },
            description: { type: String, required: true },
            keywords: { type: [String], default: [] },
            ogImage: { type: String },
        },
        required: true,
    }),
    tslib_1.__metadata("design:type", Object)
], Storefront.prototype, "seo", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            instagram: { type: String },
            telegram: { type: String },
            whatsapp: { type: String },
            website: { type: String },
        },
        default: {},
    }),
    tslib_1.__metadata("design:type", Object)
], Storefront.prototype, "socialLinks", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            showProductPrices: { type: Boolean, default: true },
            showViewCounts: { type: Boolean, default: true },
            enableSearch: { type: Boolean, default: true },
            enableFilters: { type: Boolean, default: true },
            contactInfo: {
                email: { type: String },
                phone: { type: String },
                address: { type: String },
            },
        },
        required: true,
    }),
    tslib_1.__metadata("design:type", Object)
], Storefront.prototype, "settings", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            totalViews: { type: Number, default: 0 },
            uniqueVisitors: { type: Number, default: 0 },
            averageSessionDuration: { type: Number, default: 0 },
        },
        default: { totalViews: 0, uniqueVisitors: 0, averageSessionDuration: 0 },
    }),
    tslib_1.__metadata("design:type", Object)
], Storefront.prototype, "analytics", void 0);
exports.Storefront = Storefront = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'storefronts', timestamps: true })
], Storefront);
exports.StorefrontSchema = mongoose_1.SchemaFactory.createForClass(Storefront);
exports.StorefrontSchema.index({ userId: 1 }, { unique: true });
exports.StorefrontSchema.index({ slug: 1 }, { unique: true });
exports.StorefrontSchema.index({ 'customDomain.domain': 1 }, { unique: true, sparse: true });
//# sourceMappingURL=storefront.schema.js.map