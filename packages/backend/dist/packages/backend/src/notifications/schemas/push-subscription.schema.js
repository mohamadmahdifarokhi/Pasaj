"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PushSubscriptionSchema = exports.PushSubscription = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let PushSubscription = class PushSubscription {
    userId;
    endpoint;
    keys;
    active;
    userAgent;
    lastUsed;
    createdAt;
    updatedAt;
};
exports.PushSubscription = PushSubscription;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Schema.Types.ObjectId, ref: 'User', required: true, index: true }),
    tslib_1.__metadata("design:type", mongoose_2.Schema.Types.ObjectId)
], PushSubscription.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], PushSubscription.prototype, "endpoint", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Object, required: true }),
    tslib_1.__metadata("design:type", Object)
], PushSubscription.prototype, "keys", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    tslib_1.__metadata("design:type", Boolean)
], PushSubscription.prototype, "active", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], PushSubscription.prototype, "userAgent", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], PushSubscription.prototype, "lastUsed", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], PushSubscription.prototype, "createdAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], PushSubscription.prototype, "updatedAt", void 0);
exports.PushSubscription = PushSubscription = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], PushSubscription);
exports.PushSubscriptionSchema = mongoose_1.SchemaFactory.createForClass(PushSubscription);
exports.PushSubscriptionSchema.index({ userId: 1, endpoint: 1 }, { unique: true });
//# sourceMappingURL=push-subscription.schema.js.map