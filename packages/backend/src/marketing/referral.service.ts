import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ReferralCode,
  ReferralCodeDocument,
  ReferralEvent,
  ReferralEventDocument,
} from '../schemas/referral.schema';
import { MarketingConfig, MarketingConfigDocument } from '../schemas/marketing-config.schema';
import { WalletService } from '../wallet/wallet.service';

/**
 * ReferralService
 *
 * Manages the invite-a-seller growth loop:
 *   - Every user can get a unique, shareable referral code.
 *   - New users who sign up / claim with a code create a pending ReferralEvent.
 *   - When the invitee "qualifies" (activates their store), both sides receive
 *     a wallet credit and the event is marked qualified.
 */
@Injectable()
export class ReferralService {
  private readonly logger = new Logger(ReferralService.name);

  /** Characters that avoid visual ambiguity (no O/0, I/1). */
  private static readonly CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  private static readonly CODE_LENGTH = 6;
  private static readonly MAX_RETRIES = 10;

  constructor(
    @InjectModel(ReferralCode.name) private readonly codeModel: Model<ReferralCodeDocument>,
    @InjectModel(ReferralEvent.name) private readonly eventModel: Model<ReferralEventDocument>,
    @InjectModel(MarketingConfig.name) private readonly configModel: Model<MarketingConfigDocument>,
    private readonly walletService: WalletService,
  ) {}

  // ─── Config ─────────────────────────────────────────────────────────────

  async getConfig(): Promise<MarketingConfigDocument> {
    let config = await this.configModel.findOne({ key: 'global' });
    if (!config) {
      config = await this.configModel.create({ key: 'global' });
    }
    return config;
  }

  // ─── Code management ──────────────────────────────────────────────────────

  private generateCode(): string {
    let code = '';
    for (let i = 0; i < ReferralService.CODE_LENGTH; i++) {
      const idx = Math.floor(Math.random() * ReferralService.CHARSET.length);
      code += ReferralService.CHARSET[idx];
    }
    return code;
  }

  /** Get (or lazily create) the referral code for a user. */
  async getOrCreateCode(userId: string): Promise<ReferralCodeDocument> {
    const uid = new Types.ObjectId(userId);
    const existing = await this.codeModel.findOne({ userId: uid });
    if (existing) return existing;

    for (let attempt = 0; attempt < ReferralService.MAX_RETRIES; attempt++) {
      const candidate = this.generateCode();
      const clash = await this.codeModel.findOne({ code: candidate }).lean();
      if (clash) continue;
      try {
        return await this.codeModel.create({ userId: uid, code: candidate });
      } catch (err: any) {
        if (err?.code === 11000) continue; // race — retry
        throw err;
      }
    }
    throw new BadRequestException('خطا در تولید کد دعوت یکتا. لطفاً دوباره تلاش کنید.');
  }

  async resolveCode(code: string): Promise<ReferralCodeDocument | null> {
    if (!code) return null;
    return this.codeModel.findOne({ code: code.toUpperCase().trim() });
  }

  // ─── Recording referrals ────────────────────────────────────────────────

  /**
   * Record that `referredUserId` signed up using `code`.
   * Creates a pending ReferralEvent. No reward is paid until qualification.
   * Safe to call once per new user; ignores self-referral and duplicates.
   */
  async recordSignup(code: string, referredUserId: string): Promise<ReferralEventDocument | null> {
    const config = await this.getConfig();
    if (!config.referralEnabled) return null;

    const referral = await this.resolveCode(code);
    if (!referral) {
      this.logger.warn(`Referral signup with unknown code: ${code}`);
      return null;
    }

    const referredUid = new Types.ObjectId(referredUserId);
    if (referral.userId.equals(referredUid)) {
      this.logger.warn(`Self-referral ignored for user ${referredUserId}`);
      return null;
    }

    // One referral per invitee (unique index also enforces this).
    const existing = await this.eventModel.findOne({ referredUserId: referredUid });
    if (existing) return existing;

    try {
      const event = await this.eventModel.create({
        referrerId: referral.userId,
        referredUserId: referredUid,
        code: referral.code,
        status: 'pending',
      });
      await this.codeModel.updateOne({ _id: referral._id }, { $inc: { signupCount: 1 } });
      this.logger.log(`Referral signup recorded: ${referral.code} -> user ${referredUserId}`);
      return event;
    } catch (err: any) {
      if (err?.code === 11000) {
        return this.eventModel.findOne({ referredUserId: referredUid });
      }
      throw err;
    }
  }

  /**
   * Mark a referred user as qualified and release rewards to both sides.
   * Called when the invitee activates their store (claim or first publish).
   * Idempotent: a second call is a no-op.
   */
  async qualifyReferral(referredUserId: string): Promise<ReferralEventDocument | null> {
    const referredUid = new Types.ObjectId(referredUserId);
    const event = await this.eventModel.findOne({ referredUserId: referredUid });
    if (!event || event.status !== 'pending') return event ?? null;

    const config = await this.getConfig();
    const referrerReward = config.referrerRewardIRR;
    const referredReward = config.referredRewardIRR;

    // Credit both wallets (best-effort; failures are logged but don't block).
    try {
      if (referrerReward > 0) {
        await this.walletService.topUp(
          event.referrerId.toString(),
          referrerReward,
          `پاداش دعوت دوست (کد ${event.code})`,
        );
      }
    } catch (err: any) {
      this.logger.error(`Failed to credit referrer ${event.referrerId}: ${err.message}`);
    }

    try {
      if (referredReward > 0) {
        await this.walletService.topUp(
          referredUserId,
          referredReward,
          'هدیه عضویت با کد دعوت',
        );
      }
    } catch (err: any) {
      this.logger.error(`Failed to credit invitee ${referredUserId}: ${err.message}`);
    }

    event.status = 'qualified';
    event.referrerRewardIRR = referrerReward;
    event.referredRewardIRR = referredReward;
    event.qualifiedAt = new Date();
    await event.save();

    await this.codeModel.updateOne(
      { userId: event.referrerId },
      { $inc: { qualifiedCount: 1, totalRewardIRR: referrerReward } },
    );

    this.logger.log(
      `Referral qualified: ${event.code} (referrer +${referrerReward}, invitee +${referredReward} IRR)`,
    );
    return event;
  }

  // ─── Stats ────────────────────────────────────────────────────────────────

  async getUserReferralStats(userId: string): Promise<{
    code: string;
    shareUrl: string;
    signupCount: number;
    qualifiedCount: number;
    totalRewardIRR: number;
  }> {
    const code = await this.getOrCreateCode(userId);
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://pasaj.ir';
    return {
      code: code.code,
      shareUrl: `${baseUrl}/register?ref=${code.code}`,
      signupCount: code.signupCount,
      qualifiedCount: code.qualifiedCount,
      totalRewardIRR: code.totalRewardIRR,
    };
  }

  async getLeaderboard(limit = 20): Promise<Array<{ userId: string; code: string; qualifiedCount: number; totalRewardIRR: number }>> {
    const rows = await this.codeModel
      .find({ qualifiedCount: { $gt: 0 } })
      .sort({ qualifiedCount: -1 })
      .limit(limit)
      .lean();
    return rows.map((r) => ({
      userId: r.userId.toString(),
      code: r.code,
      qualifiedCount: r.qualifiedCount,
      totalRewardIRR: r.totalRewardIRR,
    }));
  }
}
