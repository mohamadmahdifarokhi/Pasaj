import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SmsSendResult {
  /** Whether the SMS was accepted by the provider */
  accepted: boolean;
  /** Provider message id, if any */
  messageId?: string;
  /** Error message if sending failed */
  error?: string;
  /** Provider that handled the send */
  provider: string;
}

/**
 * SMS Service
 *
 * Minimal multi-provider SMS sender for OTP delivery. The active provider is
 * selected via the SMS_PROVIDER env var (see config/sms.config.ts).
 *
 *   - 'kavenegar' : Sends via the Kavenegar OTP "verify lookup" API, which is
 *                   the recommended channel for one-time codes in Iran.
 *   - 'console'   : Development fallback — logs the code to the server console
 *                   instead of sending a real SMS. Used when no provider/API
 *                   key is configured so local development still works.
 *
 * No third-party SDK is required; Kavenegar exposes a simple HTTPS GET API.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(private readonly configService: ConfigService) {}

  private get provider(): string {
    const p = (this.configService.get<string>('sms.provider') || 'console').toLowerCase();
    // Auto-downgrade to console if kavenegar selected but no API key is set.
    if (p === 'kavenegar' && !this.configService.get<string>('sms.kavenegar.apiKey')) {
      this.logger.warn('SMS_PROVIDER=kavenegar but KAVENEGAR_API_KEY is empty — falling back to console.');
      return 'console';
    }
    return p;
  }

  /**
   * Send an OTP code to a phone number.
   * Normalizes the phone to local Iranian format (09xxxxxxxxx).
   */
  async sendOtp(phone: string, code: string): Promise<SmsSendResult> {
    const normalized = this.normalizePhone(phone);

    switch (this.provider) {
      case 'kavenegar':
        return this.sendViaKavenegar(normalized, code);
      case 'console':
      default:
        this.logger.log(`[SMS:console] OTP code for ${normalized}: ${code}`);
        return { accepted: true, provider: 'console', messageId: `console-${Date.now()}` };
    }
  }

  /**
   * Normalize an Iranian phone number to local 0xxxxxxxxxx format.
   * Accepts +98..., 0098..., 98..., or 09... inputs.
   */
  normalizePhone(phone: string): string {
    let p = (phone || '').trim().replace(/[\s-]/g, '');
    if (p.startsWith('+98')) p = '0' + p.slice(3);
    else if (p.startsWith('0098')) p = '0' + p.slice(4);
    else if (p.startsWith('98') && p.length === 12) p = '0' + p.slice(2);
    else if (p.startsWith('9') && p.length === 10) p = '0' + p;
    return p;
  }

  /**
   * Send OTP via Kavenegar verify-lookup API.
   * Docs: https://kavenegar.com/rest.html (verify/lookup)
   */
  private async sendViaKavenegar(phone: string, code: string): Promise<SmsSendResult> {
    const apiKey = this.configService.get<string>('sms.kavenegar.apiKey') || '';
    const template = this.configService.get<string>('sms.kavenegar.otpTemplate') || 'pasaj-otp';

    const url =
      `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/verify/lookup.json` +
      `?receptor=${encodeURIComponent(phone)}` +
      `&token=${encodeURIComponent(code)}` +
      `&template=${encodeURIComponent(template)}`;

    try {
      const res = await fetch(url, { method: 'GET' });
      const body: any = await res.json().catch(() => ({}));
      const status = body?.return?.status;

      if (res.ok && status === 200) {
        const messageId = body?.entries?.[0]?.messageid?.toString();
        this.logger.log(`Kavenegar OTP sent to ${phone} (messageId=${messageId})`);
        return { accepted: true, provider: 'kavenegar', messageId };
      }

      const error = body?.return?.message || `HTTP ${res.status}`;
      this.logger.error(`Kavenegar OTP failed for ${phone}: ${error}`);
      return { accepted: false, provider: 'kavenegar', error };
    } catch (err: any) {
      this.logger.error(`Kavenegar request error for ${phone}: ${err?.message}`);
      return { accepted: false, provider: 'kavenegar', error: err?.message };
    }
  }
}
