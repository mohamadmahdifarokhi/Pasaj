import { Logger } from '@nestjs/common';
import {
  EmailProviderType,
  type IEmailProvider,
  type SendEmailOptions,
  type EmailSendResult,
} from '../email.interfaces';

/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
type Transporter = any;

/**
 * Lazily load nodemailer to avoid MODULE_NOT_FOUND at startup
 * when the package isn't installed yet (e.g. old Docker image).
 */
function getNodemailer(): any {
  try {
    return require('nodemailer');
  } catch {
    return null;
  }
}
/* eslint-enable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */

/**
 * SMTP Email Provider
 *
 * Uses Nodemailer to send emails via standard SMTP protocol.
 */
export class SmtpProvider implements IEmailProvider {
  readonly type = EmailProviderType.SMTP;
  private readonly logger = new Logger(SmtpProvider.name);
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
      this.logger.warn('nodemailer not available — email sending disabled');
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
      maxConnections: 5,
      maxMessages: 100,
    });

    this.logger.log(
      `SMTP provider initialised – ${config.host}:${config.port} (secure=${config.secure})`,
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
      });

      return {
        accepted: true,
        messageId: info.messageId as string,
        provider: this.type,
      };
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(`SMTP send failed: ${msg}`);
      return { accepted: false, error: msg, provider: this.type };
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
