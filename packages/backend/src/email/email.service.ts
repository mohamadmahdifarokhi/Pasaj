import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EmailProviderType,
  EmailTemplate,
  type IEmailProvider,
  type SendEmailOptions,
  type EmailSendResult,
} from './email.interfaces';
import { SmtpProvider } from './providers/smtp.provider';
import { SendGridProvider } from './providers/sendgrid.provider';
import { MailgunProvider } from './providers/mailgun.provider';
import { IranianProvider } from './providers/iranian.provider';
import { renderTemplate, buildCustomHtmlEmail } from './email-template.registry';

// ─── Delivery Tracking ────────────────────────────────────────────────────────

export interface EmailDeliveryRecord {
  id: string;
  to: string | string[];
  subject: string;
  provider: EmailProviderType;
  accepted: boolean;
  messageId?: string;
  error?: string;
  attempts: number;
  sentAt: Date;
}

/**
 * In-memory ring buffer for email delivery records.
 * In production this would be persisted to MongoDB or a dedicated log store.
 * Requirement 24.1: Track email delivery status.
 */
class DeliveryLog {
  private readonly records: EmailDeliveryRecord[] = [];
  private readonly MAX_RECORDS = 1000;
  private counter = 0;

  add(record: Omit<EmailDeliveryRecord, 'id'>): EmailDeliveryRecord {
    const full: EmailDeliveryRecord = {
      ...record,
      id: `email-${++this.counter}-${Date.now()}`,
    };
    this.records.push(full);
    if (this.records.length > this.MAX_RECORDS) {
      this.records.splice(0, this.records.length - this.MAX_RECORDS);
    }
    return full;
  }

  getAll(): EmailDeliveryRecord[] {
    return [...this.records];
  }

  getFailed(): EmailDeliveryRecord[] {
    return this.records.filter((r) => !r.accepted);
  }

  getStats(): { total: number; accepted: number; failed: number; successRate: number } {
    const total = this.records.length;
    const accepted = this.records.filter((r) => r.accepted).length;
    const failed = total - accepted;
    const successRate = total > 0 ? (accepted / total) * 100 : 100;
    return { total, accepted, failed, successRate: Math.round(successRate * 100) / 100 };
  }
}

// ─── Email Service ─────────────────────────────────────────────────────────────

/**
 * Email Service
 *
 * Multi-provider email service supporting SMTP, SendGrid, Mailgun, and Iranian
 * email services. The active provider is selected via the EMAIL_PROVIDER env var.
 *
 * Features:
 * - Provider abstraction (swap providers without code changes)
 * - Retry logic with exponential backoff
 * - Persian RTL email templates
 * - Fallback provider support
 * - Connection verification
 *
 * Requirements: 24.1-24.8 (email notifications)
 *
 * Environment variables:
 *   EMAIL_PROVIDER       – Provider to use: smtp, sendgrid, mailgun, iranian (default: smtp)
 *   EMAIL_FROM           – Sender address (default: noreply@pasaj.ir)
 *
 *   SMTP provider:
 *     SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS
 *
 *   SendGrid provider:
 *     SENDGRID_API_KEY
 *
 *   Mailgun provider:
 *     MAILGUN_API_KEY, MAILGUN_DOMAIN, MAILGUN_REGION (us|eu)
 *
 *   Iranian provider:
 *     IRANIAN_SMTP_HOST, IRANIAN_SMTP_PORT, IRANIAN_SMTP_SECURE,
 *     IRANIAN_SMTP_USER, IRANIAN_SMTP_PASS
 *
 *   Fallback (optional):
 *     EMAIL_FALLBACK_PROVIDER – Fallback provider if primary fails
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  /** Maximum number of send attempts (initial + retries) */
  private readonly MAX_RETRIES = 3;

  /** Base delay in ms before the first retry; doubles on each subsequent attempt */
  private readonly RETRY_BASE_DELAY_MS = 1_000;

  private readonly primaryProvider: IEmailProvider;
  private readonly fallbackProvider: IEmailProvider | null;
  private readonly fromAddress: string;

  /** Delivery log for tracking email send results (Requirement 24.1) */
  readonly deliveryLog = new DeliveryLog();

  constructor(private readonly configService: ConfigService) {
    this.fromAddress =
      this.configService.get<string>('EMAIL_FROM') ?? 'noreply@pasaj.ir';

    const providerType = this.resolveProviderType(
      this.configService.get<string>('EMAIL_PROVIDER') ?? 'smtp',
    );
    this.primaryProvider = this.createProvider(providerType);

    const fallbackType = this.configService.get<string>('EMAIL_FALLBACK_PROVIDER');
    this.fallbackProvider = fallbackType
      ? this.createProvider(this.resolveProviderType(fallbackType))
      : null;

    this.logger.log(
      `Email service initialised – primary: ${providerType}` +
        (this.fallbackProvider ? `, fallback: ${fallbackType}` : ''),
    );
  }

  /**
   * Send an email with retry logic and optional fallback provider.
   *
   * On transient failures the method retries up to MAX_RETRIES times using
   * exponential back-off. If all retries fail and a fallback provider is
   * configured, it attempts to send via the fallback.
   */
  async sendEmail(options: SendEmailOptions): Promise<EmailSendResult> {
    // Try primary provider with retries
    const result = await this.sendWithRetries(this.primaryProvider, options);
    if (result.accepted) {
      return result;
    }

    // Try fallback provider if configured
    if (this.fallbackProvider) {
      this.logger.warn(
        `Primary provider failed, attempting fallback (${this.fallbackProvider.type})`,
      );
      const fallbackResult = await this.sendWithRetries(
        this.fallbackProvider,
        options,
      );
      if (fallbackResult.accepted) {
        return fallbackResult;
      }
    }

    return result;
  }

  /**
   * Send an email using a specific template.
   *
   * @param template  Template type to use
   * @param to        Recipient email address(es)
   * @param data      Template variables
   */
  async sendTemplateEmail(
    template: EmailTemplate,
    to: string | string[],
    data: Record<string, unknown>,
  ): Promise<EmailSendResult> {
    const rendered = renderTemplate(template, data);
    return this.sendEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
  }

  /**
   * Verify that the primary provider connection is healthy.
   */
  async verifyConnection(): Promise<boolean> {
    try {
      const result = await this.primaryProvider.verify();
      if (result) {
        this.logger.log('Email provider connection verified successfully');
      } else {
        this.logger.warn('Email provider connection verification failed');
      }
      return result;
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Email provider verification error: ${msg}`);
      return false;
    }
  }

  /**
   * Get the active provider type.
   */
  getProviderType(): EmailProviderType {
    return this.primaryProvider.type;
  }

  /**
   * Get email delivery log records.
   * Requirements: 24.1
   */
  getDeliveryLog(): EmailDeliveryRecord[] {
    return this.deliveryLog.getAll();
  }

  /**
   * Get failed delivery records for retry/monitoring.
   * Requirements: 24.1
   */
  getFailedDeliveries(): EmailDeliveryRecord[] {
    return this.deliveryLog.getFailed();
  }

  /**
   * Get delivery statistics (total, accepted, failed, success rate).
   * Requirements: 24.1
   */
  getDeliveryStats(): { total: number; accepted: number; failed: number; successRate: number } {
    return this.deliveryLog.getStats();
  }

  // ─── Convenience Methods for Specific Notification Types ──────────────────

  /**
   * Requirement 24.1: Send email notification when Store_Account is created.
   */
  async sendConfirmationEmail(to: string, username: string): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplate.ACCOUNT_CREATED, to, { username });
  }

  /**
   * Requirement 24.2: Send email notification when verification is completed.
   */
  async sendVerificationCompleteEmail(
    to: string,
    instagramHandle: string,
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplate.VERIFICATION_COMPLETE, to, {
      instagramHandle,
    });
  }

  /**
   * Requirement 24.3: Send email notification when bulk import completes.
   */
  async sendImportCompleteEmail(
    to: string,
    itemsImported: number,
    itemsFailed: number,
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplate.IMPORT_COMPLETE, to, {
      itemsImported,
      itemsFailed,
    });
  }

  /**
   * Requirement 24.4: Send email notification when Storage_Quota reaches 80%.
   */
  async sendStorageWarningEmail(
    to: string,
    usagePercent: number,
    usedGB: number,
    totalGB: number,
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplate.STORAGE_WARNING, to, {
      usagePercent,
      usedGB,
      totalGB,
    });
  }

  /**
   * Requirement 24.5: Send email notification when Storage_Quota is exceeded.
   */
  async sendStorageExceededEmail(
    to: string,
    usedGB: number,
    totalGB: number,
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplate.STORAGE_EXCEEDED, to, {
      usedGB,
      totalGB,
    });
  }

  /**
   * Requirement 24.6: Send email notification when subscription renewal is due.
   */
  async sendSubscriptionRenewalEmail(
    to: string,
    planName: string,
    renewalDate: string,
    amount: number,
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplate.SUBSCRIPTION_RENEWAL, to, {
      planName,
      renewalDate,
      amount,
    });
  }

  /**
   * Requirement 24.7: Send email notification when Custom_Domain SSL certificate expires soon.
   */
  async sendSslExpiryWarningEmail(
    to: string,
    domain: string,
    expiryDate: string,
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplate.SSL_EXPIRY_WARNING, to, {
      domain,
      expiryDate,
    });
  }

  /**
   * Requirement 24.8: Send email notification when Content_Item is removed by moderation.
   */
  async sendContentRemovedEmail(
    to: string,
    contentTitle: string,
    reason: string,
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplate.CONTENT_REMOVED, to, {
      contentTitle,
      reason,
    });
  }

  /**
   * Requirement 25.5: Apply custom branding to email notifications.
   * Sends an email wrapped in the store's custom branding (logo, colors, store name).
   * Falls back to standard Pasaj branding if no custom branding is provided.
   */
  async sendBrandedEmail(
    to: string,
    subject: string,
    bodyHtml: string,
    branding?: {
      storeName?: string;
      logo?: string;
      primaryColor?: string;
    },
  ): Promise<EmailSendResult> {
    const storeName = branding?.storeName || 'پاساژ';
    const logoUrl = branding?.logo;
    const primaryColor = branding?.primaryColor || '#6c47ff';

    const logoHtml = logoUrl
      ? `<img src="${logoUrl}" alt="${storeName}" style="height:40px;max-width:160px;object-fit:contain;" />`
      : `<span style="font-size:20px;font-weight:700;color:#ffffff;">${storeName}</span>`;

    const brandedHtml = buildCustomHtmlEmail(
      bodyHtml,
      subject,
      { storeName, logoHtml, primaryColor },
    );

    return this.sendEmail({ to, subject, html: brandedHtml });
  }

  /**
   * Requirement 19.5: Password reset functionality via email verification.
   */
  async sendPasswordResetEmail(to: string, resetUrl: string): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplate.PASSWORD_RESET, to, { resetUrl });
  }

  /**
   * Send a one-time verification code (OTP) email in Persian.
   */
  async sendOtpEmail(
    to: string,
    code: string,
    minutes = 5,
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplate.OTP_CODE, to, { code, minutes });
  }

  // ─── HTML Template Helpers ────────────────────────────────────────────────

  /**
   * Wrap arbitrary HTML content in a minimal, RTL-aware email shell.
   * Pass optional branding to apply store-specific logo and colors (Requirement 25.5).
   */
  buildHtmlEmail(
    content: string,
    title = 'پاساژ',
    branding?: { storeName?: string; logoHtml?: string; primaryColor?: string },
  ): string {
    return buildCustomHtmlEmail(content, title, branding);
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  private async sendWithRetries(
    provider: IEmailProvider,
    options: SendEmailOptions,
  ): Promise<EmailSendResult> {
    const { to } = options;
    let lastResult: EmailSendResult = { accepted: false, error: 'No attempts made' };
    let attempt = 1;

    for (; attempt <= this.MAX_RETRIES; attempt++) {
      lastResult = await provider.send(options, this.fromAddress);

      if (lastResult.accepted) {
        this.logger.log(
          `Email sent via ${provider.type} to ${Array.isArray(to) ? to.join(', ') : to} ` +
            `(messageId=${lastResult.messageId}, attempt=${attempt})`,
        );

        // Record successful delivery
        this.deliveryLog.add({
          to,
          subject: options.subject,
          provider: provider.type,
          accepted: true,
          messageId: lastResult.messageId,
          attempts: attempt,
          sentAt: new Date(),
        });

        return lastResult;
      }

      this.logger.warn(
        `Email send attempt ${attempt}/${this.MAX_RETRIES} via ${provider.type} failed: ${lastResult.error}`,
      );

      if (attempt < this.MAX_RETRIES) {
        const delay = this.RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
        await this.sleep(delay);
      }
    }

    this.logger.error(
      `Failed to send email via ${provider.type} to ${Array.isArray(to) ? to.join(', ') : to} ` +
        `after ${this.MAX_RETRIES} attempts: ${lastResult.error}`,
    );

    // Record failed delivery
    this.deliveryLog.add({
      to,
      subject: options.subject,
      provider: provider.type,
      accepted: false,
      error: lastResult.error,
      attempts: attempt - 1,
      sentAt: new Date(),
    });

    return lastResult;
  }

  private resolveProviderType(value: string): EmailProviderType {
    const normalized = value.toLowerCase().trim();
    switch (normalized) {
      case 'sendgrid':
        return EmailProviderType.SENDGRID;
      case 'mailgun':
        return EmailProviderType.MAILGUN;
      case 'iranian':
        return EmailProviderType.IRANIAN;
      case 'smtp':
      default:
        return EmailProviderType.SMTP;
    }
  }

  private createProvider(type: EmailProviderType): IEmailProvider {
    switch (type) {
      case EmailProviderType.SENDGRID: {
        const apiKey = this.configService.get<string>('SENDGRID_API_KEY');
        if (!apiKey) {
          this.logger.warn(
            'SENDGRID_API_KEY not configured, falling back to SMTP',
          );
          return this.createSmtpProvider();
        }
        return new SendGridProvider({ apiKey });
      }

      case EmailProviderType.MAILGUN: {
        const apiKey = this.configService.get<string>('MAILGUN_API_KEY');
        const domain = this.configService.get<string>('MAILGUN_DOMAIN');
        if (!apiKey || !domain) {
          this.logger.warn(
            'MAILGUN_API_KEY or MAILGUN_DOMAIN not configured, falling back to SMTP',
          );
          return this.createSmtpProvider();
        }
        const region =
          (this.configService.get<string>('MAILGUN_REGION') as 'us' | 'eu') ?? 'us';
        return new MailgunProvider({ apiKey, domain, region });
      }

      case EmailProviderType.IRANIAN: {
        const host =
          this.configService.get<string>('IRANIAN_SMTP_HOST') ??
          this.configService.get<string>('SMTP_HOST') ??
          'localhost';
        const port = parseInt(
          this.configService.get<string>('IRANIAN_SMTP_PORT') ??
            this.configService.get<string>('SMTP_PORT') ??
            '587',
          10,
        );
        const secure =
          (this.configService.get<string>('IRANIAN_SMTP_SECURE') ??
            this.configService.get<string>('SMTP_SECURE')) === 'true' ||
          port === 465;
        const user =
          this.configService.get<string>('IRANIAN_SMTP_USER') ??
          this.configService.get<string>('SMTP_USER');
        const pass =
          this.configService.get<string>('IRANIAN_SMTP_PASS') ??
          this.configService.get<string>('SMTP_PASS');
        return new IranianProvider({ host, port, secure, user, pass });
      }

      case EmailProviderType.SMTP:
      default:
        return this.createSmtpProvider();
    }
  }

  private createSmtpProvider(): SmtpProvider {
    const host = this.configService.get<string>('SMTP_HOST') ?? 'localhost';
    const port = parseInt(
      this.configService.get<string>('SMTP_PORT') ?? '587',
      10,
    );
    const secure =
      this.configService.get<string>('SMTP_SECURE') === 'true' || port === 465;
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');
    return new SmtpProvider({ host, port, secure, user, pass });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
