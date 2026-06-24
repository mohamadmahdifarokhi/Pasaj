import { Logger } from '@nestjs/common';
import {
  EmailProviderType,
  type IEmailProvider,
  type SendEmailOptions,
  type EmailSendResult,
} from '../email.interfaces';

/**
 * SendGrid Email Provider
 *
 * Uses SendGrid's Web API v3 to send emails.
 * Requires a SendGrid API key configured via SENDGRID_API_KEY env var.
 *
 * This provider uses the HTTP API directly (no SDK dependency) to keep
 * the package lightweight and avoid version conflicts.
 */
export class SendGridProvider implements IEmailProvider {
  readonly type = EmailProviderType.SENDGRID;
  private readonly logger = new Logger(SendGridProvider.name);
  private readonly apiKey: string;
  private readonly apiUrl = 'https://api.sendgrid.com/v3/mail/send';

  constructor(config: { apiKey: string }) {
    this.apiKey = config.apiKey;
    this.logger.log('SendGrid provider initialised');
  }

  async send(options: SendEmailOptions, from: string): Promise<EmailSendResult> {
    const { to, subject, text, html, replyTo } = options;

    const recipients = Array.isArray(to) ? to : [to];
    const personalizations = [
      {
        to: recipients.map((email) => ({ email })),
      },
    ];

    const body: Record<string, unknown> = {
      personalizations,
      from: { email: from },
      subject,
      content: [],
    };

    const content: Array<{ type: string; value: string }> = [];
    if (text) content.push({ type: 'text/plain', value: text });
    if (html) content.push({ type: 'text/html', value: html });
    if (content.length === 0) content.push({ type: 'text/plain', value: '' });
    body.content = content;

    if (replyTo) {
      body.reply_to = { email: replyTo };
    }

    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (response.status === 202 || response.status === 200) {
        const messageId =
          response.headers.get('x-message-id') || `sg-${Date.now()}`;
        return {
          accepted: true,
          messageId,
          provider: this.type,
        };
      }

      const errorBody = await response.text();
      this.logger.warn(
        `SendGrid API returned ${response.status}: ${errorBody}`,
      );
      return {
        accepted: false,
        error: `SendGrid API error: ${response.status} - ${errorBody}`,
        provider: this.type,
      };
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(`SendGrid send failed: ${msg}`);
      return {
        accepted: false,
        error: msg,
        provider: this.type,
      };
    }
  }

  async verify(): Promise<boolean> {
    try {
      // Validate API key by calling the SendGrid API
      const response = await fetch(
        'https://api.sendgrid.com/v3/scopes',
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
          },
        },
      );
      return response.status === 200;
    } catch {
      return false;
    }
  }
}
