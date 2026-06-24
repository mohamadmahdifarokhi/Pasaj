"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletTransactionSchema = exports.WalletTransaction = exports.WalletSchema = exports.Wallet = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let Wallet = class Wallet {
    userId;
    balance;
    totalCharged;
    totalTopUp;
    createdAt;
    updatedAt;
};
exports.Wallet = Wallet;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, unique: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], Wallet.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0, min: 0 }),
    tslib_1.__metadata("design:type", Number)
], Wallet.prototype, "balance", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    tslib_1.__metadata("design:type", Number)
], Wallet.prototype, "totalCharged", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    tslib_1.__metadata("design:type", Number)
], Wallet.prototype, "totalTopUp", void 0);
exports.Wallet = Wallet = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'wallets', timestamps: true })
], Wallet);
exports.WalletSchema = mongoose_1.SchemaFactory.createForClass(Wallet);
exports.WalletSchema.index({ userId: 1 }, { unique: true });
let WalletTransaction = class WalletTransaction {
    userId;
    type;
    amount;
    balanceAfter;
    description;
    referenceId;
    referenceType;
    fileSizeBytes;
    createdAt;
};
exports.WalletTransaction = WalletTransaction;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], WalletTransaction.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['charge', 'topup', 'refund'] }),
    tslib_1.__metadata("design:type", String)
], WalletTransaction.prototype, "type", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, min: 0 }),
    tslib_1.__metadata("design:type", Number)
], WalletTransaction.prototype, "amount", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", Number)
], WalletTransaction.prototype, "balanceAfter", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], WalletTransaction.prototype, "description", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], WalletTransaction.prototype, "referenceId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ enum: ['content', 'import_job', 'manual'] }),
    tslib_1.__metadata("design:type", String)
], WalletTransaction.prototype, "referenceType", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Number)
], WalletTransaction.prototype, "fileSizeBytes", void 0);
exports.WalletTransaction = WalletTransaction = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'wallet_transactions', timestamps: true })
], WalletTransaction);
exports.WalletTransactionSchema = mongoose_1.SchemaFactory.createForClass(WalletTransaction);
exports.WalletTransactionSchema.index({ userId: 1, createdAt: -1 });
exports.WalletTransactionSchema.index({ referenceId: 1 });
//# sourceMappingURL=wallet.schema.js.map