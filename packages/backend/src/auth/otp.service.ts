import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { RedisService } from '../redis/redis.service';
import { SmsService } from './sms.service';
import { EmailService as CoreEmailService } from '../email/email.service';

export type OtpChannel = 'phone' | 'email';

interface OtpRecord {
  codeHash: string;
  attempts: number;
  createdAt: number;
}

/**
 * OtpService
 *
 * Generates, stores, and verifies one-time codes for phone (SMS) and email.
 *
 * Codes are stored in Redis (hashed, never in plaintext) with a TTL. A separate
 * cooldown key rate-limits resends. Verification enforces a max-attempts limit
 * to prevent brute-forcing.
 *
 * Falls back to an in-memory store if Redis is unavailable so local/dev flows
 * still work (not suitable for multi-instance production without Redis).
 */
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private readonly memStore = new Map<string, { value: string; expiresAt: number }>();

  constructor(
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly smsService: SmsService,
    private readonly coreEmailService: CoreEmailService,
  ) {}

  private get ttlSeconds(): number {
    return this.configService.get<number>('sms.otp.ttlSeconds') ?? 300;
  }
  private get codeLength(): number {
    return this.configService.get<number>('sms.otp.length') ?? 6;
  }
  private get maxAttempts(): number {
    return this.configService.get<number>('sms.otp.maxAttempts') ?? 5;
  }
  private get resendCooldown(): number {
    return this.configService.get<number>('sms.otp.resendCooldownSeconds') ?? 60;
  }

  private otpKey(channel: OtpChannel, target: string): string {
    return `otp:${channel}:${target.toLowerCase()}`;
  }
  private cooldownKey(channel: OtpChannel, target: string): string {
    return `otp:cooldown:${channel}:${target.toLowerCase()}`;
  }

  private generateNumericCode(): string {
    const max = 10 ** this.codeLength;
    const n = crypto.randomInt(0, max);
    return n.toString().padStart(this.codeLength, '0');
  }

  private hashCode(code: string): string {
    return crypto.createHash('sha256').update(code).digest('hex');
  }

  // ─── Storage helpers (Redis with in-memory fallback) ──────────────────────

  private async storeSet(key: string, value: string, ttl: number): Promise<void> {
    if (this.redisService.isReady()) {
      await this.redisService.set(key, value, ttl);
    } else {
      this.memStore.set(key, { value, expiresAt: Date.now() + ttl * 1000 });
    }
  }

  private async storeGet(key: string): Promise<string | null> {
    if (this.redisService.isReady()) {
      return this.redisService.get(key);
    }
    const entry = this.memStore.get(key);
    if (!entry) return null;
    if (entry.expiresAt < Date.now()) {
      this.memStore.delete(key);
      return null;
    }
    return entry.value;
  }

  private async storeDel(key: string): Promise<void> {
    if (this.redisService.isReady()) {
      await this.redisService.del(key);
    } else {
      this.memStore.delete(key);
    }
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  /**
   * Generate and send an OTP to the given target via the channel.
   * Enforces a resend cooldown.
   */
  async sendOtp(channel: OtpChannel, target: string): Promise<{ sent: boolean; cooldownSeconds: number }> {
    if (!target) {
      throw new BadRequestException('مقصد ارسال کد الزامی است');
    }

    // Cooldown check
    const cooldown = await this.storeGet(this.cooldownKey(channel, target));
    if (cooldown) {
      throw new BadRequestException(
        `لطفاً ${this.resendCooldown} ثانیه صبر کنید و دوباره تلاش کنید`,
      );
    }

    const code = this.generateNumericCode();
    const record: OtpRecord = {
      codeHash: this.hashCode(code),
      attempts: 0,
      createdAt: Date.now(),
    };

    await this.storeSet(this.otpKey(channel, target), JSON.stringify(record), this.ttlSeconds);
    await this.storeSet(this.cooldownKey(channel, target), '1', this.resendCooldown);

    // Deliver
    if (channel === 'phone') {
      const result = await this.smsService.sendOtp(target, code);
      if (!result.accepted) {
        this.logger.error(`Failed to send phone OTP to ${target}: ${result.error}`);
        throw new BadRequestException('ارسال پیامک ناموفق بود. لطفاً بعداً تلاش کنید');
      }
    } else {
      const result = await this.coreEmailService.sendOtpEmail(
        target,
        code,
        Math.round(this.ttlSeconds / 60),
      );
      if (!result.accepted) {
        this.logger.error(`Failed to send email OTP to ${target}: ${result.error}`);
        throw new BadRequestException('ارسال ایمیل ناموفق بود. لطفاً بعداً تلاش کنید');
      }
    }

    this.logger.log(`OTP sent via ${channel} to ${target}`);
    return { sent: true, cooldownSeconds: this.resendCooldown };
  }

  /**
   * Verify an OTP code for the given channel/target.
   * Returns true on success and clears the stored code. Throws on
   * invalid/expired codes or exceeding the attempt limit.
   */
  async verifyOtp(channel: OtpChannel, target: string, code: string): Promise<boolean> {
    if (!code) {
      throw new BadRequestException('کد تأیید الزامی است');
    }

    const key = this.otpKey(channel, target);
    const raw = await this.storeGet(key);
    if (!raw) {
      throw new BadRequestException('کد تأیید منقضی شده یا یافت نشد. کد جدید درخواست کنید');
    }

    const record: OtpRecord = JSON.parse(raw);

    if (record.attempts >= this.maxAttempts) {
      await this.storeDel(key);
      throw new BadRequestException('تعداد تلاش‌ها بیش از حد مجاز است. کد جدید درخواست کنید');
    }

    const matches = crypto.timingSafeEqual(
      Buffer.from(record.codeHash, 'hex'),
      Buffer.from(this.hashCode(code), 'hex'),
    );

    if (!matches) {
      record.attempts += 1;
      // Preserve remaining TTL roughly by re-storing with full TTL window guard
      await this.storeSet(key, JSON.stringify(record), this.ttlSeconds);
      const remaining = this.maxAttempts - record.attempts;
      throw new BadRequestException(
        remaining > 0
          ? `کد نادرست است. ${remaining} تلاش باقی مانده`
          : 'کد نادرست است. کد جدید درخواست کنید',
      );
    }

    // Success — invalidate the code
    await this.storeDel(key);
    this.logger.log(`OTP verified via ${channel} for ${target}`);
    return true;
  }
}
