"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShortLinkSchema = exports.ShortLink = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let ShortLink = class ShortLink {
    code;
    targetUrl;
    alias;
    userId;
    clickCount;
    isActive;
    createdAt;
    updatedAt;
};
exports.ShortLink = ShortLink;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true, unique: true, index: true, minlength: 5, maxlength: 5 }),
    tslib_1.__metadata("design:type", String)
], ShortLink.prototype, "code", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true }),
    tslib_1.__metadata("design:type", String)
], ShortLink.prototype, "targetUrl", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String, default: null, sparse: true, unique: true }),
    tslib_1.__metadata("design:type", String)
], ShortLink.prototype, "alias", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, index: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ShortLink.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    tslib_1.__metadata("design:type", Number)
], ShortLink.prototype, "clickCount", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Boolean, default: true }),
    tslib_1.__metadata("design:type", Boolean)
], ShortLink.prototype, "isActive", void 0);
exports.ShortLink = ShortLink = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'short_links', timestamps: true })
], ShortLink);
exports.ShortLinkSchema = mongoose_1.SchemaFactory.createForClass(ShortLink);
exports.ShortLinkSchema.index({ userId: 1, createdAt: -1 });
//# sourceMappingURL=short-link.schema.js.map