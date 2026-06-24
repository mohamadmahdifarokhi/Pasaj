import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Wallet, WalletDocument, WalletTransaction, WalletTransactionDocument } from '../schemas/wallet.schema';
import { PricingConfig, PricingConfigDocument } from '../schemas/pricing-config.schema';

/**
 * WalletService
 *
 * Manages user wallet balances and integration-based billing.
 * Admin can configure pricing tiers via PricingConfig.
 */
@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    @InjectModel(Wallet.name) private readonly walletModel: Model<WalletDocument>,
    @InjectModel(WalletTransaction.name) private readonly txModel: Model<WalletTransactionDocument>,
    @InjectModel(PricingConfig.name) private readonly pricingModel: Model<PricingConfigDocument>,
  ) {}

  // ─── Wallet CRUD ──────────────────────────────────────────────────────────

  async getOrCreateWallet(userId: string): Promise<WalletDocument> {
    const uid = new Types.ObjectId(userId);
    // Use raw collection to avoid Mongoose 8 ObjectId casting bugs
    const rawCol = (this.walletModel as any).collection;
    const existing = await rawCol.findOne({ userId: uid });
    if (existing) {
      // Wrap in Mongoose document for compatibility
      return new this.walletModel(existing);
    }
    // Create using raw upsert to avoid duplicate key errors
    await rawCol.updateOne(
      { userId: uid },
      { $setOnInsert: { userId: uid, balance: 0, totalTopUp: 0, totalCharged: 0, createdAt: new Date(), updatedAt: new Date() } },
      { upsert: true },
    );
    const doc = await rawCol.findOne({ userId: uid });
    return new this.walletModel(doc);
  }

  async getBalance(userId: string): Promise<number> {
    const uid = new Types.ObjectId(userId);
    const rawCol = (this.walletModel as any).collection;
    const wallet = await rawCol.findOne({ userId: uid });
    if (!wallet) {
      // Create wallet with 0 balance
      await rawCol.updateOne(
        { userId: uid },
        { $setOnInsert: { userId: uid, balance: 0, totalTopUp: 0, totalCharged: 0, createdAt: new Date(), updatedAt: new Date() } },
        { upsert: true },
      );
      return 0;
    }
    return wallet.balance || 0;
  }

  async topUp(userId: string, amount: number, description?: string): Promise<WalletDocument> {
    if (amount <= 0) throw new BadRequestException('مبلغ شارژ باید مثبت باشد');
    const uid = new Types.ObjectId(userId);
    const rawCol = (this.walletModel as any).collection;

    // Ensure wallet exists
    await rawCol.updateOne(
      { userId: uid },
      { $setOnInsert: { userId: uid, balance: 0, totalTopUp: 0, totalCharged: 0, createdAt: new Date(), updatedAt: new Date() } },
      { upsert: true },
    );

    // Atomic increment
    const result = await rawCol.findOneAndUpdate(
      { userId: uid },
      { $inc: { balance: amount, totalTopUp: amount }, $set: { updatedAt: new Date() } },
      { returnDocument: 'after' },
    );

    const newBalance = result?.balance || amount;

    // Record transaction
    await this.txModel.create({
      userId: uid,
      type: 'topup',
      amount,
      balanceAfter: newBalance,
      description: description || 'شارژ کیف پول',
    });

    this.logger.log(`Wallet topped up: user=${userId} amount=${amount} balance=${newBalance}`);
    return result as any;
  }

  /**
   * Charge wallet for an integration upload.
   * Calculates cost based on file size and admin-configured pricing tiers.
   */
  async chargeForIntegration(
    userId: string,
    fileSizeBytes: number,
    referenceId?: string,
    referenceType?: 'content' | 'import_job',
  ): Promise<{ charged: number; balanceAfter: number }> {
    const pricing = await this.getPricingConfig();

    if (!pricing.integrationBillingEnabled) {
      return { charged: 0, balanceAfter: await this.getBalance(userId) };
    }

    const fileSizeMB = fileSizeBytes / (1024 * 1024);
    const cost = this.calculateCost(fileSizeMB, pricing);

    if (cost === 0) return { charged: 0, balanceAfter: await this.getBalance(userId) };

    const wallet = await this.getOrCreateWallet(userId);
    if (wallet.balance < cost) {
      throw new BadRequestException(
        `موجودی کیف پول کافی نیست. موجودی: ${wallet.balance.toLocaleString('fa-IR')} ریال، هزینه: ${cost.toLocaleString('fa-IR')} ریال`,
      );
    }

    wallet.balance -= cost;
    wallet.totalCharged += cost;
    await wallet.save();

    await this.txModel.create({
      userId: new Types.ObjectId(userId),
      type: 'charge',
      amount: cost,
      balanceAfter: wallet.balance,
      description: `هزینه آپلود از طریق اینتگریشن (${fileSizeMB.toFixed(1)} MB)`,
      referenceId: referenceId ? new Types.ObjectId(referenceId) : undefined,
      referenceType,
      fileSizeBytes,
    });

    this.logger.log(`Integration charge: user=${userId} size=${fileSizeMB.toFixed(1)}MB cost=${cost} balance=${wallet.balance}`);
    return { charged: cost, balanceAfter: wallet.balance };
  }

  /**
   * Charge wallet a fixed amount (for API request-based billing like Instagram sync).
   */
  async chargeFixed(
    userId: string,
    amount: number,
    description: string,
    referenceType?: 'content' | 'import_job',
  ): Promise<{ charged: number; balanceAfter: number }> {
    if (amount <= 0) return { charged: 0, balanceAfter: await this.getBalance(userId) };

    const uid = new Types.ObjectId(userId);
    const rawCol = (this.walletModel as any).collection;
    const wallet = await rawCol.findOne({ userId: uid });

    if (!wallet || wallet.balance < amount) {
      const bal = wallet?.balance || 0;
      throw new BadRequestException(
        `موجودی کیف پول کافی نیست. موجودی: ${bal.toLocaleString('fa-IR')} ریال، هزینه: ${amount.toLocaleString('fa-IR')} ریال`,
      );
    }

    const newBalance = wallet.balance - amount;
    await rawCol.updateOne(
      { _id: wallet._id },
      { $set: { balance: newBalance, totalCharged: (wallet.totalCharged || 0) + amount, updatedAt: new Date() } },
    );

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

  /**
   * Calculate cost for a given file size using pricing tiers.
   */
  calculateCost(fileSizeMB: number, pricing: PricingConfigDocument): number {
    const tier = pricing.integrationPricingTiers.find(
      (t) => fileSizeMB >= t.minSizeMB && (t.maxSizeMB === undefined || fileSizeMB < t.maxSizeMB),
    );

    if (!tier) return pricing.minimumChargeIRR;

    const cost = Math.ceil(fileSizeMB * tier.pricePerMB);
    return Math.max(cost, pricing.minimumChargeIRR);
  }

  async getTransactions(
    userId: string,
    page = 1,
    limit = 20,
  ): Promise<{ transactions: WalletTransactionDocument[]; total: number }> {
    const uid = new Types.ObjectId(userId);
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

  // ─── Pricing Config ───────────────────────────────────────────────────────

  async getPricingConfig(): Promise<PricingConfigDocument> {
    let config = await this.pricingModel.findOne({ key: 'global' });
    if (!config) {
      config = await this.pricingModel.create({ key: 'global' });
    }
    return config;
  }

  async updatePricingConfig(
    updates: Partial<{
      integrationPricingTiers: PricingConfigDocument['integrationPricingTiers'];
      minimumChargeIRR: number;
      freeMonthlyUploadMB: number;
      integrationBillingEnabled: boolean;
      overageRatePerGBIRR: number;
    }>,
  ): Promise<PricingConfigDocument> {
    const config = await this.getPricingConfig();
    Object.assign(config, updates);
    await config.save();
    this.logger.log('Pricing config updated by admin');
    return config;
  }

  /**
   * Preview cost for a given file size without charging.
   */
  async previewCost(fileSizeBytes: number): Promise<{
    fileSizeMB: number;
    cost: number;
    tier: string;
  }> {
    const pricing = await this.getPricingConfig();
    const fileSizeMB = fileSizeBytes / (1024 * 1024);
    const tier = pricing.integrationPricingTiers.find(
      (t) => fileSizeMB >= t.minSizeMB && (t.maxSizeMB === undefined || fileSizeMB < t.maxSizeMB),
    );
    const cost = this.calculateCost(fileSizeMB, pricing);
    return { fileSizeMB, cost, tier: tier?.label || 'نامشخص' };
  }
}
