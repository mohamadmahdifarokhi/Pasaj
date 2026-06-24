import { Logger } from '@nestjs/common';
import {
  EmailProviderType,
  type IEmailProvider,
  type SendEmailOptions,
  type EmailSendResult,
} from '../email.interfaces';

/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
type Transporter = any;

function getNodemailer(): any {
  try { return require('nodemailer'); } catch { return null; }
}
/* eslint-enable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */

/**
 * Iranian Email Provider
 *
 * Specialized SMTP provider configured for Iranian email services
 * (e.g., Parsmail, MailServer.ir, or local SMTP servers hosted in Iran).
 *
 * This provider is optimized for:
 * - Iranian network conditions (longer timeouts)
 * - Persian character encoding (UTF-8)
 * - Local SMTP servers that may not support all modern TLS features
 */
export class IranianProvider implements IEmailProvider {
  readonly type = EmailProviderType.IRANIAN;
  private readonly logger = new Logger(IranianProvider.name);
  private readonly transporter: Transporter;

  constructor(config: {
    host: string;
    port: number;
    secure: boolean;
    user?: string;
    pass?: string;
  }) {
    const nodemailer = getNodemailer();
    if (!nodemailer) {
      this.logger.warn('nodemailer not available — Iranian email sending disabled');
      this.transporter = null;
      return;
    }

    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      ...(config.user && config.pass
        ? { auth: { user: config.user, pass: config.pass } }
        : {}),
      pool: true,
      maxConnections: 3,
      maxMessages: 50,
      // Longer timeouts for Iranian network conditions
      connectionTimeout: 30_000,
      greetingTimeout: 30_000,
      socketTimeout: 60_000,
      // Allow self-signed certificates common in Iranian services
      tls: {
        rejectUnauthorized: false,
      },
    });

    this.logger.log(
      `Iranian email provider initialised – ${config.host}:${config.port}`,
    );
  }

  async send(options: SendEmailOptions, from: string): Promise<EmailSendResult> {
    if (!this.transporter) {
      return { accepted: false, error: 'nodemailer not available', provider: this.type };
    }

    const { to, subject, text, html, replyTo, cc, bcc } = options;

    try {
      const info = await this.transporter.sendMail({
        from,
        to: Array.isArray(to) ? to.join(', ') : to,
        subject,
        text,
        html,
        replyTo,
        cc: Array.isArray(cc) ? cc.join(', ') : cc,
        bcc: Array.isArray(bcc) ? bcc.join(', ') : bcc,
        // Ensure proper encoding for Persian content
        encoding: 'utf-8',
        headers: {
          'Content-Language': 'fa',
        },
      });

      return {
        accepted: true,
        messageId: info.messageId as string,
        provider: this.type,
      };
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Iranian provider send failed: ${msg}`);
      return {
        accepted: false,
        error: msg,
        provider: this.type,
      };
    }
  }

  async verify(): Promise<boolean> {
    if (!this.transporter) return false;
    try {
      await this.transporter.verify();
      return true;
    } catch {
      return false;
    }
  }
}
