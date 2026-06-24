import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  VerificationRequest,
  VerificationRequestDocument,
  VerificationStatus,
} from '../schemas/verification-request.schema';

/**
 * Shape of a Bale Bot API update (Telegram-compatible).
 */
export interface BaleUpdate {
  update_id?: number;
  message?: {
    message_id?: number;
    from?: { id?: number | string; username?: string; first_name?: string };
    chat?: { id?: number | string };
    text?: string;
  };
}

/**
 * BaleBotService
 *
 * Handles incoming Bale messages for social-account verification.
 *
 * Flow:
 * 1. User requests Bale verification in the dashboard and gets an 8-char code.
 * 2. User sends that code to the Pasaj bot on Bale.
 * 3. Bale calls our webhook → this service matches the code to a pending
 *    verification request, records that the bot received it (botReceivedAt),
 *    moves it to IN_PROGRESS, and replies to the user in Bale.
 * 4. An admin gives final approval in the admin panel (manualReview), which
 *    marks the social account verified.
 */
@Injectable()
export class BaleBotService {
  private readonly logger = new Logger(BaleBotService.name);

  constructor(
    private readonly configService: ConfigService,
    @InjectModel(VerificationRequest.name)
    private readonly verificationModel: Model<VerificationRequestDocument>,
  ) {}

  get isConfigured(): boolean {
    return !!this.configService.get<string>('bale.botToken');
  }

  /**
   * Validate the webhook secret supplied by Bale (or our proxy).
   * If no secret is configured, validation is skipped (dev convenience).
   */
  validateWebhookSecret(provided?: string): boolean {
    const expected = this.configService.get<string>('bale.webhookSecret') || '';
    if (!expected) return true;
    return provided === expected;
  }

  /**
   * Process a single Bale update. Returns a short status for logging/tests.
   */
  async handleUpdate(update: BaleUpdate): Promise<{ matched: boolean; message: string }> {
    const text = update?.message?.text?.trim();
    const chatId = update?.message?.chat?.id ?? update?.message?.from?.id;
    const senderId = update?.message?.from?.id?.toString();

    if (!text) {
      return { matched: false, message: 'no text' };
    }

    // Extract a candidate code: 8-char alphanumeric (matches generateVerificationCode)
    const candidate = this.extractCode(text);
    if (!candidate) {
      if (chatId != null) {
        await this.sendMessage(chatId, 'سلام! لطفاً کد تأیید ۸ کاراکتری خود را که در پاساژ دریافت کرده‌اید ارسال کنید.');
      }
      return { matched: false, message: 'no code in text' };
    }

    // Find a matching pending/in-progress Bale verification request
    const request = await this.verificationModel
      .findOne({
        platform: 'bale',
        verificationCode: candidate,
        status: { $in: [VerificationStatus.PENDING, VerificationStatus.IN_PROGRESS, 'pending', 'in_progress'] as any },
      })
      .sort({ createdAt: -1 })
      .exec();

    if (!request) {
      if (chatId != null) {
        await this.sendMessage(chatId, 'کد واردشده نامعتبر یا منقضی شده است. لطفاً از داشبورد پاساژ کد جدید بگیرید.');
      }
      return { matched: false, message: 'no matching request' };
    }

    // Check expiry
    if (request.expiresAt && request.expiresAt < new Date()) {
      if (chatId != null) {
        await this.sendMessage(chatId, 'این کد منقضی شده است. لطفاً از داشبورد پاساژ کد جدید بگیرید.');
      }
      return { matched: false, message: 'expired' };
    }

    // Record receipt — admin still approves
    request.botReceivedAt = new Date();
    request.botSenderId = senderId;
    request.status = VerificationStatus.IN_PROGRESS;
    request.attempts.push({
      timestamp: new Date(),
      method: request.method,
      status: 'success',
      notes: `کد از طریق بات بله دریافت شد${senderId ? ` (sender: ${senderId})` : ''}`,
    });
    await request.save();

    this.logger.log(`Bale code matched for request ${(request as any)._id} (sender ${senderId})`);

    if (chatId != null) {
      await this.sendMessage(
        chatId,
        '✅ کد شما دریافت شد. حساب بله شما در صف بررسی نهایی توسط ادمین قرار گرفت و به‌زودی تأیید می‌شود.',
      );
    }

    return { matched: true, message: 'code received, pending admin approval' };
  }

  /**
   * Extract an 8-character verification code (A-Z, 2-9) from arbitrary text.
   */
  private extractCode(text: string): string | null {
    const upper = text.toUpperCase().replace(/\s+/g, '');
    const match = upper.match(/[A-Z2-9]{8}/);
    return match ? match[0] : null;
  }

  /**
   * Send a text message back to the user via the Bale Bot API.
   * No-op (logged) if the bot token is not configured.
   */
  async sendMessage(chatId: number | string, text: string): Promise<void> {
    const token = this.configService.get<string>('bale.botToken') || '';
    const apiBase = this.configService.get<string>('bale.apiBase') || 'https://tapi.bale.ai';

    if (!token) {
      this.logger.warn(`[Bale:disabled] would send to ${chatId}: ${text}`);
      return;
    }

    try {
      const res = await fetch(`${apiBase}/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text }),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        this.logger.error(`Bale sendMessage failed (${res.status}): ${body}`);
      }
    } catch (err: any) {
      this.logger.error(`Bale sendMessage error: ${err?.message}`);
    }
  }
}
