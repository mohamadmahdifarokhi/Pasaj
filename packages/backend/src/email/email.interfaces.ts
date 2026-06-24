/**
 * Email Service Interfaces
 *
 * Defines the contracts for the email service module.
 * Supports multiple providers: SMTP (Nodemailer), SendGrid, Mailgun, and Iranian services.
 * Requirements: 24.1-24.8 (email notifications)
 */

export interface SendEmailOptions {
  /** Recipient email address(es) */
  to: string | string[];
  /** Email subject line */
  subject: string;
  /** Plain-text fallback body */
  text?: string;
  /** HTML body (preferred over text when provided) */
  html?: string;
  /** Optional reply-to address */
  replyTo?: string;
  /** Optional CC recipients */
  cc?: string | string[];
  /** Optional BCC recipients */
  bcc?: string | string[];
}

export interface EmailTemplateData {
  [key: string]: string | number | boolean | undefined;
}

export interface EmailSendResult {
  /** Whether the email was accepted by the provider */
  accepted: boolean;
  /** Message ID assigned by the provider */
  messageId?: string;
  /** Error message if sending failed */
  error?: string;
  /** Which provider was used to send */
  provider?: EmailProviderType;
}

/**
 * Supported email providers.
 */
export enum EmailProviderType {
  /** Standard SMTP via Nodemailer */
  SMTP = 'smtp',
  /** SendGrid API */
  SENDGRID = 'sendgrid',
  /** Mailgun API */
  MAILGUN = 'mailgun',
  /** Iranian email service (e.g., MailerSend, or local SMTP) */
  IRANIAN = 'iranian',
}

/**
 * Supported email template types.
 *
 * Each template corresponds to a specific notification event
 * as defined in Requirement 24.
 */
export enum EmailTemplate {
  /** 24.1: Store_Account created */
  ACCOUNT_CREATED = 'account_created',
  /** 24.2: Verification completed */
  VERIFICATION_COMPLETE = 'verification_complete',
  /** 24.3: Bulk import completes */
  IMPORT_COMPLETE = 'import_complete',
  /** 24.4: Storage_Quota reaches 80% */
  STORAGE_WARNING = 'storage_warning',
  /** 24.5: Storage_Quota exceeded */
  STORAGE_EXCEEDED = 'storage_exceeded',
  /** 24.6: Subscription renewal due */
  SUBSCRIPTION_RENEWAL = 'subscription_renewal',
  /** 24.7: Custom_Domain SSL certificate expires soon */
  SSL_EXPIRY_WARNING = 'ssl_expiry_warning',
  /** 24.8: Content_Item removed by moderation */
  CONTENT_REMOVED = 'content_removed',
  /** Password reset */
  PASSWORD_RESET = 'password_reset',
  /** One-time verification code (email OTP) */
  OTP_CODE = 'otp_code',
}

/**
 * Email configuration interface for SMTP settings.
 */
export interface EmailConfig {
  /** SMTP server hostname */
  host: string;
  /** SMTP server port */
  port: number;
  /** Whether to use TLS from the start */
  secure: boolean;
  /** SMTP authentication username */
  user?: string;
  /** SMTP authentication password */
  pass?: string;
  /** Sender address shown to recipients */
  from: string;
}

/**
 * Abstract email provider interface.
 * All providers must implement this contract.
 */
export interface IEmailProvider {
  /** Provider type identifier */
  readonly type: EmailProviderType;

  /**
   * Send an email through this provider.
   */
  send(options: SendEmailOptions, from: string): Promise<EmailSendResult>;

  /**
   * Verify that the provider connection/credentials are valid.
   */
  verify(): Promise<boolean>;
}
