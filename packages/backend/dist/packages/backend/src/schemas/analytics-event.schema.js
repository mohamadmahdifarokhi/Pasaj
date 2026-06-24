"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalyticsEventSchema = exports.AnalyticsEvent = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let AnalyticsEvent = class AnalyticsEvent {
    type;
    userId;
    contentId;
    productId;
    metadata;
    sessionId;
    timestamp;
};
exports.AnalyticsEvent = AnalyticsEvent;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['view', 'click', 'share', 'save', 'product_click'] }),
    tslib_1.__metadata("design:type", String)
], AnalyticsEvent.prototype, "type", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], AnalyticsEvent.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Content' }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], AnalyticsEvent.prototype, "contentId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Product' }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], AnalyticsEvent.prototype, "productId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            ipAddress: { type: String, required: true },
            userAgent: { type: String, required: true },
            referrer: { type: String },
            country: { type: String },
            city: { type: String },
            device: { type: String, enum: ['mobile', 'tablet', 'desktop'], required: true },
            browser: { type: String },
            os: { type: String },
        },
        required: true,
    }),
    tslib_1.__metadata("design:type", Object)
], AnalyticsEvent.prototype, "metadata", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], AnalyticsEvent.prototype, "sessionId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: Date.now }),
    tslib_1.__metadata("design:type", Date)
], AnalyticsEvent.prototype, "timestamp", void 0);
exports.AnalyticsEvent = AnalyticsEvent = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'analytics_events', timestamps: true })
], AnalyticsEvent);
exports.AnalyticsEventSchema = mongoose_1.SchemaFactory.createForClass(AnalyticsEvent);
exports.AnalyticsEventSchema.index({ userId: 1 });
exports.AnalyticsEventSchema.index({ contentId: 1 });
exports.AnalyticsEventSchema.index({ productId: 1 });
exports.AnalyticsEventSchema.index({ timestamp: -1 });
exports.AnalyticsEventSchema.index({ sessionId: 1 });
exports.AnalyticsEventSchema.index({ userId: 1, timestamp: -1 });
exports.AnalyticsEventSchema.index({ contentId: 1, timestamp: -1 });
exports.AnalyticsEventSchema.index({ timestamp: 1 }, { expireAfterSeconds: 7776000 });
//# sourceMappingURL=analytics-event.schema.js.map