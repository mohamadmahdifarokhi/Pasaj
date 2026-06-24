import { Logger } from '@nestjs/common';
import {
  EmailProviderType,
  type IEmailProvider,
  type SendEmailOptions,
  type EmailSendResult,
} from '../email.interfaces';

/**
 * Mailgun Email Provider
 *
 * Uses Mailgun's HTTP API to send emails.
 * Requires MAILGUN_API_KEY and MAILGUN_DOMAIN env vars.
 *
 * This provider uses the HTTP API directly (no SDK dependency) to keep
 * the package lightweight.
 */
export class MailgunProvider implements IEmailProvider {
  readonly type = EmailProviderType.MAILGUN;
  private readonly logger = new Logger(MailgunProvider.name);
  private readonly apiKey: string;
  private readonly domain: string;
  private readonly baseUrl: string;

  constructor(config: { apiKey: string; domain: string; region?: 'us' | 'eu' }) {
    this.apiKey = config.apiKey;
    this.domain = config.domain;
    this.baseUrl =
      config.region === 'eu'
        ? 'https://api.eu.mailgun.net/v3'
        : 'https://api.mailgun.net/v3';
    this.logger.log(`Mailgun provider initialised – domain: ${config.domain}`);
  }

  async send(options: SendEmailOptions, from: string): Promise<EmailSendResult> {
    const { to, subject, text, html, replyTo } = options;

    const recipients = Array.isArray(to) ? to.join(', ') : to;

    const formData = new URLSearchParams();
    formData.append('from', from);
    formData.append('to', recipients);
    formData.append('subject', subject);
    if (text) formData.append('text', text);
    if (html) formData.append('html', html);
    if (replyTo) formData.append('h:Reply-To', replyTo);

    const url = `${this.baseUrl}/${this.domain}/messages`;
    const authHeader = `Basic ${Buffer.from(`api:${this.apiKey}`).toString('base64')}`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString(),
      });

      if (response.ok) {
        const data = (await response.json()) as { id?: string; message?: string };
        return {
          accepted: true,
          messageId: data.id || `mg-${Date.now()}`,
          provider: this.type,
        };
      }

      const errorBody = await response.text();
      this.logger.warn(
        `Mailgun API returned ${response.status}: ${errorBody}`,
      );
      return {
        accepted: false,
        error: `Mailgun API error: ${response.status} - ${errorBody}`,
        provider: this.type,
      };
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Mailgun send failed: ${msg}`);
      return {
        accepted: false,
        error: msg,
        provider: this.type,
      };
    }
  }

  async verify(): Promise<boolean> {
    try {
      const url = `${this.baseUrl}/${this.domain}`;
      const authHeader = `Basic ${Buffer.from(`api:${this.apiKey}`).toString('base64')}`;

      const response = await fetch(url, {
        method: 'GET',
        headers: { Authorization: authHeader },
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
