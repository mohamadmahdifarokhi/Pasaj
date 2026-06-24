"use strict";
var WalletService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const wallet_schema_1 = require("../schemas/wallet.schema");
const pricing_config_schema_1 = require("../schemas/pricing-config.schema");
let WalletService = WalletService_1 = class WalletService {
    walletModel;
    txModel;
    pricingModel;
    logger = new common_1.Logger(WalletService_1.name);
    constructor(walletModel, txModel, pricingModel) {
        this.walletModel = walletModel;
        this.txModel = txModel;
        this.pricingModel = pricingModel;
    }
    async getOrCreateWallet(userId) {
        const uid = new mongoose_2.Types.ObjectId(userId);
        const rawCol = this.walletModel.collection;
        const existing = await rawCol.findOne({ userId: uid });
        if (existing) {
            return new this.walletModel(existing);
        }
        await rawCol.updateOne({ userId: uid }, { $setOnInsert: { userId: uid, balance: 0, totalTopUp: 0, totalCharged: 0, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true });
        const doc = await rawCol.findOne({ userId: uid });
        return new this.walletModel(doc);
    }
    async getBalance(userId) {
        const uid = new mongoose_2.Types.ObjectId(userId);
        const rawCol = this.walletModel.collection;
        const wallet = await rawCol.findOne({ userId: uid });
        if (!wallet) {
            await rawCol.updateOne({ userId: uid }, { $setOnInsert: { userId: uid, balance: 0, totalTopUp: 0, totalCharged: 0, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true });
            return 0;
        }
        return wallet.balance || 0;
    }
    async topUp(userId, amount, description) {
        if (amount <= 0)
            throw new common_1.BadRequestException('مبلغ شارژ باید مثبت باشد');
        const uid = new mongoose_2.Types.ObjectId(userId);
        const rawCol = this.walletModel.collection;
        await rawCol.updateOne({ userId: uid }, { $setOnInsert: { userId: uid, balance: 0, totalTopUp: 0, totalCharged: 0, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true });
        const result = await rawCol.findOneAndUpdate({ userId: uid }, { $inc: { balance: amount, totalTopUp: amount }, $set: { updatedAt: new Date() } }, { returnDocument: 'after' });
        const newBalance = result?.balance || amount;
        await this.txModel.create({
            userId: uid,
            type: 'topup',
            amount,
            balanceAfter: newBalance,
            description: description || 'شارژ کیف پول',
        });
        this.logger.log(`Wallet topped up: user=${userId} amount=${amount} balance=${newBalance}`);
        return result;
    }
    async chargeForIntegration(userId, fileSizeBytes, referenceId, referenceType) {
        const pricing = await this.getPricingConfig();
        if (!pricing.integrationBillingEnabled) {
            return { charged: 0, balanceAfter: await this.getBalance(userId) };
        }
        const fileSizeMB = fileSizeBytes / (1024 * 1024);
        const cost = this.calculateCost(fileSizeMB, pricing);
        if (cost === 0)
            return { charged: 0, balanceAfter: await this.getBalance(userId) };
        const wallet = await this.getOrCreateWallet(userId);
        if (wallet.balance < cost) {
            throw new common_1.BadRequestException(`موجودی کیف پول کافی نیست. موجودی: ${wallet.balance.toLocaleString('fa-IR')} ریال، هزینه: ${cost.toLocaleString('fa-IR')} ریال`);
        }
        wallet.balance -= cost;
        wallet.totalCharged += cost;
        await wallet.save();
        await this.txModel.create({
            userId: new mongoose_2.Types.ObjectId(userId),
            type: 'charge',
            amount: cost,
            balanceAfter: wallet.balance,
            description: `هزینه آپلود از طریق اینتگریشن (${fileSizeMB.toFixed(1)} MB)`,
            referenceId: referenceId ? new mongoose_2.Types.ObjectId(referenceId) : undefined,
            referenceType,
            fileSizeBytes,
        });
        this.logger.log(`Integration charge: user=${userId} size=${fileSizeMB.toFixed(1)}MB cost=${cost} balance=${wallet.balance}`);
        return { charged: cost, balanceAfter: wallet.balance };
    }
    async chargeFixed(userId, amount, description, referenceType) {
        if (amount <= 0)
            return { charged: 0, balanceAfter: await this.getBalance(userId) };
        const uid = new mongoose_2.Types.ObjectId(userId);
        const rawCol = this.walletModel.collection;
        const wallet = await rawCol.findOne({ userId: uid });
        if (!wallet || wallet.balance < amount) {
            const bal = wallet?.balance || 0;
            throw new common_1.BadRequestException(`موجودی کیف پول کافی نیست. موجودی: ${bal.toLocaleString('fa-IR')} ریال، هزینه: ${amount.toLocaleString('fa-IR')} ریال`);
        }
        const newBalance = wallet.balance - amount;
        await rawCol.updateOne({ _id: wallet._id }, { $set: { balance: newBalance, totalCharged: (wallet.totalCharged || 0) + amount, updatedAt: new Date() } });
        await this.txModel.create({
            userId: uid,
            type: 'charge',
            amount,
            balanceAfter: newBalance,
            description,
            referenceType,
        });
        this.logger.log(`Fixed charge: user=${userId} amount=${amount} balance=${newBalance}`);
        return { charged: amount, balanceAfter: newBalance };
    }
    calculateCost(fileSizeMB, pricing) {
        const tier = pricing.integrationPricingTiers.find((t) => fileSizeMB >= t.minSizeMB && (t.maxSizeMB === undefined || fileSizeMB < t.maxSizeMB));
        if (!tier)
            return pricing.minimumChargeIRR;
        const cost = Math.ceil(fileSizeMB * tier.pricePerMB);
        return Math.max(cost, pricing.minimumChargeIRR);
    }
    async getTransactions(userId, page = 1, limit = 20) {
        const uid = new mongoose_2.Types.ObjectId(userId);
        const [transactions, total] = await Promise.all([
            this.txModel
                .find({ userId: uid })
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            this.txModel.countDocuments({ userId: uid }),
        ]);
        return { transactions, total };
    }
    async getPricingConfig() {
        let config = await this.pricingModel.findOne({ key: 'global' });
        if (!config) {
            config = await this.pricingModel.create({ key: 'global' });
        }
        return config;
    }
    async updatePricingConfig(updates) {
        const config = await this.getPricingConfig();
        Object.assign(config, updates);
        await config.save();
        this.logger.log('Pricing config updated by admin');
        return config;
    }
    async previewCost(fileSizeBytes) {
        const pricing = await this.getPricingConfig();
        const fileSizeMB = fileSizeBytes / (1024 * 1024);
        const tier = pricing.integrationPricingTiers.find((t) => fileSizeMB >= t.minSizeMB && (t.maxSizeMB === undefined || fileSizeMB < t.maxSizeMB));
        const cost = this.calculateCost(fileSizeMB, pricing);
        return { fileSizeMB, cost, tier: tier?.label || 'نامشخص' };
    }
};
exports.WalletService = WalletService;
exports.WalletService = WalletService = WalletService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(wallet_schema_1.Wallet.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(wallet_schema_1.WalletTransaction.name)),
    tslib_1.__param(2, (0, mongoose_1.InjectModel)(pricing_config_schema_1.PricingConfig.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model])
], WalletService);
//# sourceMappingURL=wallet.service.js.map