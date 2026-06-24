"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InventoryChangeSchema = exports.InventoryChange = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let InventoryChange = class InventoryChange {
    productId;
    userId;
    delta;
    previousQuantity;
    newQuantity;
    reason;
    note;
};
exports.InventoryChange = InventoryChange;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Product', required: true, index: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], InventoryChange.prototype, "productId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, index: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], InventoryChange.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", Number)
], InventoryChange.prototype, "delta", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, min: 0 }),
    tslib_1.__metadata("design:type", Number)
], InventoryChange.prototype, "previousQuantity", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, min: 0 }),
    tslib_1.__metadata("design:type", Number)
], InventoryChange.prototype, "newQuantity", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        enum: ['manual_adjustment', 'sale', 'return', 'restock', 'correction', 'initial'],
        default: 'manual_adjustment',
    }),
    tslib_1.__metadata("design:type", String)
], InventoryChange.prototype, "reason", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], InventoryChange.prototype, "note", void 0);
exports.InventoryChange = InventoryChange = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'inventory_changes', timestamps: true })
], InventoryChange);
exports.InventoryChangeSchema = mongoose_1.SchemaFactory.createForClass(InventoryChange);
exports.InventoryChangeSchema.index({ productId: 1, createdAt: -1 });
exports.InventoryChangeSchema.index({ userId: 1, createdAt: -1 });
//# sourceMappingURL=inventory-change.schema.js.map