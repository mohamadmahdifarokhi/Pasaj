"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubscriptionSchema = exports.Subscription = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let Subscription = class Subscription {
    userId;
    plan;
    status;
    currentPeriodStart;
    currentPeriodEnd;
    autoRenew;
    features;
    usage;
    createdAt;
    updatedAt;
};
exports.Subscription = Subscription;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, unique: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], Subscription.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['free', 'starter', 'growth', 'enterprise'], default: 'free' }),
    tslib_1.__metadata("design:type", String)
], Subscription.prototype, "plan", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['active', 'cancelled', 'expired', 'suspended'], default: 'active' }),
    tslib_1.__metadata("design:type", String)
], Subscription.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: () => new Date() }),
    tslib_1.__metadata("design:type", Date)
], Subscription.prototype, "currentPeriodStart", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", Date)
], Subscription.prototype, "currentPeriodEnd", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: true }),
    tslib_1.__metadata("design:type", Boolean)
], Subscription.prototype, "autoRenew", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            maxStorageGB: { type: Number, required: true },
            maxVideos: { type: Number, required: true },
            maxProducts: { type: Number, required: true },
            customDomain: { type: Boolean, required: true },
            advancedAnalytics: { type: Boolean, required: true },
            prioritySupport: { type: Boolean, required: true },
            whiteLabel: { type: Boolean, required: true },
            apiAccess: { type: Boolean, required: true },
            bulkImport: { type: Boolean, required: true },
        },
        required: true,
    }),
    tslib_1.__metadata("design:type", Object)
], Subscription.prototype, "features", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            storageUsedGB: { type: Number, required: true, default: 0 },
            videoCount: { type: Number, required: true, default: 0 },
            productCount: { type: Number, required: true, default: 0 },
            monthlyViews: { type: Number, required: true, default: 0 },
            bandwidthUsedGB: { type: Number, required: true, default: 0 },
        },
        required: true,
        default: {
            storageUsedGB: 0,
            videoCount: 0,
            productCount: 0,
            monthlyViews: 0,
            bandwidthUsedGB: 0,
        },
    }),
    tslib_1.__metadata("design:type", Object)
], Subscription.prototype, "usage", void 0);
exports.Subscription = Subscription = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'subscriptions', timestamps: true })
], Subscription);
exports.SubscriptionSchema = mongoose_1.SchemaFactory.createForClass(Subscription);
exports.SubscriptionSchema.index({ userId: 1 }, { unique: true });
exports.SubscriptionSchema.index({ status: 1 });
exports.SubscriptionSchema.index({ currentPeriodEnd: 1 });
exports.SubscriptionSchema.index({ plan: 1 });
//# sourceMappingURL=subscription.schema.js.map