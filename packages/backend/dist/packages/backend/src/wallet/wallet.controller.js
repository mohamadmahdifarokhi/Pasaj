"use strict";
var WalletController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const wallet_service_1 = require("./wallet.service");
const zarinpal_service_1 = require("./zarinpal.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_role_guard_1 = require("../auth/guards/admin-role.guard");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const payment_transaction_schema_1 = require("../schemas/payment-transaction.schema");
let WalletController = WalletController_1 = class WalletController {
    walletService;
    zarinpalService;
    paymentTxModel;
    logger = new common_1.Logger(WalletController_1.name);
    constructor(walletService, zarinpalService, paymentTxModel) {
        this.walletService = walletService;
        this.zarinpalService = zarinpalService;
        this.paymentTxModel = paymentTxModel;
    }
    async getWallet(req) {
        const userId = req.user.userId || req.user._id?.toString();
        const balance = await this.walletService.getBalance(userId);
        const rawCol = this.walletService.walletModel?.collection;
        if (rawCol) {
            const doc = await rawCol.findOne({ userId: new mongoose_2.Types.ObjectId(userId) });
            if (doc) {
                return {
                    balance: doc.balance || 0,
                    totalCharged: doc.totalCharged || 0,
                    totalTopUp: doc.totalTopUp || 0,
                };
            }
        }
        return { balance, totalCharged: 0, totalTopUp: 0 };
    }
    async getTransactions(req, page, limit) {
        const userId = req.user.userId || req.user._id?.toString();
        return this.walletService.getTransactions(userId, page, Math.min(limit, 100));
    }
    async topUp(req, body) {
        const userId = req.user.userId || req.user._id?.toString();
        return this.walletService.topUp(userId, body.amount, body.description);
    }
    async topupRequest(req, body) {
        const userId = req.user.userId || req.user._id?.toString();
        const amount = body.amount;
        if (!amount || amount < 10000) {
            throw new common_1.BadRequestException('حداقل مبلغ شارژ ۱۰,۰۰۰ ریال است');
        }
        if (amount > 500000000) {
            throw new common_1.BadRequestException('حداکثر مبلغ شارژ ۵۰۰,۰۰۰,۰۰۰ ریال است');
        }
        const callbackUrl = `${process.env.API_URL || 'http://localhost:3001/api'}/wallet/topup/verify`;
        const { authority, gatewayUrl } = await this.zarinpalService.requestPayment(amount, 'شارژ کیف پول پاساژ', callbackUrl);
        const rawCol = this.paymentTxModel.collection;
        await rawCol.insertOne({
            userId: new mongoose_2.Types.ObjectId(userId),
            authority,
            amount,
            status: 'pending',
            description: 'شارژ کیف پول از درگاه زرین‌پال',
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        this.logger.log(`Payment request created: user=${userId}, amount=${amount}, authority=${authority}`);
        return { gatewayUrl, authority };
    }
    async topupVerify(authority, status, res) {
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
        const rawCol = this.paymentTxModel.collection;
        const tx = await rawCol.findOne({ authority, status: 'pending' });
        if (!tx) {
            this.logger.warn(`Payment verify: no pending transaction found for authority=${authority}`);
            return res.redirect(`${frontendUrl}/dashboard/wallet?status=failed&reason=not_found`);
        }
        if (status !== 'OK') {
            await rawCol.updateOne({ _id: tx._id }, { $set: { status: 'failed', updatedAt: new Date() } });
            this.logger.log(`Payment cancelled by user: authority=${authority}`);
            return res.redirect(`${frontendUrl}/dashboard/wallet?status=failed&reason=cancelled`);
        }
        try {
            const { refId, cardPan } = await this.zarinpalService.verifyPayment(authority, tx.amount);
            await rawCol.updateOne({ _id: tx._id }, { $set: { status: 'success', refId, cardPan, updatedAt: new Date() } });
            const userId = tx.userId.toString();
            await this.walletService.topUp(userId, tx.amount, 'شارژ از درگاه زرین‌پال');
            this.logger.log(`Payment successful: user=${userId}, amount=${tx.amount}, refId=${refId}`);
            return res.redirect(`${frontendUrl}/dashboard/wallet?status=success&amount=${tx.amount}&refId=${refId}`);
        }
        catch (err) {
            await rawCol.updateOne({ _id: tx._id }, { $set: { status: 'failed', updatedAt: new Date() } });
            this.logger.error(`Payment verification failed: authority=${authority}, error=${err.message}`);
            return res.redirect(`${frontendUrl}/dashboard/wallet?status=failed&reason=verify_failed`);
        }
    }
    async previewCost(sizeBytes) {
        return this.walletService.previewCost(sizeBytes);
    }
    async getPricing() {
        return this.walletService.getPricingConfig();
    }
    async updatePricing(body) {
        return this.walletService.updatePricingConfig(body);
    }
};
exports.WalletController = WalletController;
tslib_1.__decorate([
    (0, common_1.Get)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], WalletController.prototype, "getWallet", null);
tslib_1.__decorate([
    (0, common_1.Get)('transactions'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Query)('page', new common_1.DefaultValuePipe(1), common_1.ParseIntPipe)),
    tslib_1.__param(2, (0, common_1.Query)('limit', new common_1.DefaultValuePipe(20), common_1.ParseIntPipe)),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Number, Number]),
    tslib_1.__metadata("design:returntype", Promise)
], WalletController.prototype, "getTransactions", null);
tslib_1.__decorate([
    (0, common_1.Post)('top-up'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], WalletController.prototype, "topUp", null);
tslib_1.__decorate([
    (0, common_1.Post)('topup/request'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], WalletController.prototype, "topupRequest", null);
tslib_1.__decorate([
    (0, common_1.Get)('topup/verify'),
    tslib_1.__param(0, (0, common_1.Query)('Authority')),
    tslib_1.__param(1, (0, common_1.Query)('Status')),
    tslib_1.__param(2, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], WalletController.prototype, "topupVerify", null);
tslib_1.__decorate([
    (0, common_1.Get)('preview-cost'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Query)('sizeBytes', common_1.ParseIntPipe)),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Number]),
    tslib_1.__metadata("design:returntype", Promise)
], WalletController.prototype, "previewCost", null);
tslib_1.__decorate([
    (0, common_1.Get)('pricing'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], WalletController.prototype, "getPricing", null);
tslib_1.__decorate([
    (0, common_1.Post)('admin/pricing'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_role_guard_1.AdminRoleGuard),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], WalletController.prototype, "updatePricing", null);
exports.WalletController = WalletController = WalletController_1 = tslib_1.__decorate([
    (0, common_1.Controller)('wallet'),
    tslib_1.__param(2, (0, mongoose_1.InjectModel)(payment_transaction_schema_1.PaymentTransaction.name)),
    tslib_1.__metadata("design:paramtypes", [wallet_service_1.WalletService,
        zarinpal_service_1.ZarinpalService,
        mongoose_2.Model])
], WalletController);
//# sourceMappingURL=wallet.controller.js.map