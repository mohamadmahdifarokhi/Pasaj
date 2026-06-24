"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentTransactionSchema = exports.PaymentTransaction = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let PaymentTransaction = class PaymentTransaction {
    userId;
    authority;
    amount;
    status;
    refId;
    cardPan;
    description;
    createdAt;
    updatedAt;
};
exports.PaymentTransaction = PaymentTransaction;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], PaymentTransaction.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    tslib_1.__metadata("design:type", String)
], PaymentTransaction.prototype, "authority", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, min: 10000 }),
    tslib_1.__metadata("design:type", Number)
], PaymentTransaction.prototype, "amount", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['pending', 'success', 'failed'], default: 'pending' }),
    tslib_1.__metadata("design:type", String)
], PaymentTransaction.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Number)
], PaymentTransaction.prototype, "refId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], PaymentTransaction.prototype, "cardPan", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 'شارژ کیف پول از درگاه زرین‌پال' }),
    tslib_1.__metadata("design:type", String)
], PaymentTransaction.prototype, "description", void 0);
exports.PaymentTransaction = PaymentTransaction = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'payment_transactions', timestamps: true })
], PaymentTransaction);
exports.PaymentTransactionSchema = mongoose_1.SchemaFactory.createForClass(PaymentTransaction);
exports.PaymentTransactionSchema.index({ userId: 1, createdAt: -1 });
exports.PaymentTransactionSchema.index({ authority: 1 }, { unique: true });
exports.PaymentTransactionSchema.index({ status: 1 });
//# sourceMappingURL=payment-transaction.schema.js.map