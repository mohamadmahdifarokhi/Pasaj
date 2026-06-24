import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

/**
 * ZarinpalService (ZarinPal Payment Gateway)
 *
 * Handles payment requests and verification for wallet top-up.
 * Uses sandbox in development, production API in production.
 *
 * Setup:
 *   1. Register at https://www.zarinpal.com/
 *   2. Get merchant ID from dashboard
 *   3. Set ZARINPAL_MERCHANT_ID in .env
 *   4. Set ZARINPAL_SANDBOX=false for production
 */
@Injectable()
export class ZarinpalService {
  private readonly logger = new Logger(ZarinpalService.name);

  constructor(private readonly config: ConfigService) {}

  get merchantId(): string {
    return this.config.get<string>('ZARINPAL_MERCHANT_ID') || 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx';
  }

  get isSandbox(): boolean {
    const val = this.config.get<string>('ZARINPAL_SANDBOX');
    return val !== 'false';
  }

  private get baseUrl(): string {
    return this.isSandbox
      ? 'https://sandbox.zarinpal.com/pg/v4/payment'
      : 'https://api.zarinpal.com/pg/v4/payment';
  }

  private get gatewayBase(): string {
    return this.isSandbox
      ? 'https://sandbox.zarinpal.com/pg/StartPay'
      : 'https://www.zarinpal.com/pg/StartPay';
  }

  /**
   * Request a new payment from ZarinPal.
   * In sandbox mode: simulates payment (no real gateway redirect needed)
   * In production: creates real payment request
   */
  async requestPayment(
    amount: number,
    description: string,
    callbackUrl: string,
    email?: string,
    mobile?: string,
  ): Promise<{ authority: string; gatewayUrl: string }> {
    this.logger.log(`Requesting payment: ${amount} IRR — ${description} (sandbox: ${this.isSandbox})`);

    // In sandbox mode: generate fake authority and redirect to our own verify endpoint
    if (this.isSandbox) {
      const fakeAuthority = 'SANDBOX_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      // Redirect directly to our callback with OK status (simulates successful payment)
      const gatewayUrl = `${callbackUrl}?Authority=${fakeAuthority}&Status=OK`;
      this.logger.log(`[SANDBOX] Simulated payment: authority=${fakeAuthority}`);
      return { authority: fakeAuthority, gatewayUrl };
    }

    // Production: real ZarinPal API
    try {
      const res = await axios.post(`${this.baseUrl}/request.json`, {
        merchant_id: this.merchantId,
        amount,
        description,
        callback_url: callbackUrl,
        metadata: {
          email: email || undefined,
          mobile: mobile || undefined,
        },
      }, { timeout: 15000 });

      const data = res.data?.data;
      if (!data?.authority || data?.code !== 100) {
        const errCode = data?.code || res.data?.errors?.code || 'unknown';
        throw new Error(`ZarinPal error code: ${errCode}`);
      }

      const authority = data.authority;
      const gatewayUrl = `${this.gatewayBase}/${authority}`;

      this.logger.log(`Payment requested: authority=${authority}`);
      return { authority, gatewayUrl };
    } catch (err: any) {
      this.logger.error(`ZarinPal request failed: ${err.message}`);
      throw new Error(`خطا در اتصال به درگاه پرداخت: ${err.message}`);
    }
  }

  /**
   * Verify a payment after user returns from gateway.
   * In sandbox mode: always succeeds
   * In production: verifies with ZarinPal API
   */
  async verifyPayment(
    authority: string,
    amount: number,
  ): Promise<{ refId: number; cardPan: string }> {
    this.logger.log(`Verifying payment: authority=${authority}, amount=${amount}`);

    // Sandbox: always succeed
    if (this.isSandbox || authority.startsWith('SANDBOX_')) {
      const fakeRefId = Math.floor(Math.random() * 900000000) + 100000000;
      this.logger.log(`[SANDBOX] Payment verified: refId=${fakeRefId}`);
      return { refId: fakeRefId, cardPan: '6219-****-****-3456' };
    }

    // Production: real verification
    try {
      const res = await axios.post(`${this.baseUrl}/verify.json`, {
        merchant_id: this.merchantId,
        authority,
        amount,
      }, { timeout: 15000 });

      const data = res.data?.data;
      if (!data || (data.code !== 100 && data.code !== 101)) {
        const errCode = data?.code || res.data?.errors?.code || 'unknown';
        throw new Error(`Verification failed: code ${errCode}`);
      }

      const refId = data.ref_id;
      const cardPan = data.card_pan || '';

      this.logger.log(`Payment verified: refId=${refId}, cardPan=${cardPan}`);
      return { refId, cardPan };
    } catch (err: any) {
      this.logger.error(`ZarinPal verify failed: ${err.message}`);
      throw new Error(`خطا در تایید پرداخت: ${err.message}`);
    }
  }
}
