import { registerAs } from '@nestjs/config';

/**
 * Email configuration factory.
 *
 * Centralizes all email-related environment variables into a typed
 * configuration namespace. Access via ConfigService.get('email.host'), etc.
 *
 * Environment variables:
 *   SMTP_HOST     – SMTP server hostname (default: localhost)
 *   SMTP_PORT     – SMTP server port (default: 587)
 *   SMTP_SECURE   – Use TLS from the start (default: false)
 *   SMTP_USER     – SMTP authentication username
 *   SMTP_PASS     – SMTP authentication password
 *   EMAIL_FROM    – Sender address (default: noreply@pasaj.ir)
 *
 * Supports SendGrid, Mailgun, or Iranian SMTP providers by simply
 * changing the host/port/credentials.
 *
 * Examples:
 *   SendGrid:  SMTP_HOST=smtp.sendgrid.net, SMTP_PORT=587, SMTP_USER=apikey, SMTP_PASS=<api-key>
 *   Mailgun:   SMTP_HOST=smtp.mailgun.org, SMTP_PORT=587, SMTP_USER=postmaster@domain, SMTP_PASS=<key>
 *   Iranian:   SMTP_HOST=mail.example.ir, SMTP_PORT=465, SMTP_SECURE=true
 *
 * Requirements: 24.1-24.8 (email notifications)
 */
export default registerAs('email', () => {
  const port = parseInt(process.env.SMTP_PORT ?? '587', 10);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  return {
    host: process.env.SMTP_HOST ?? 'localhost',
    port,
    secure,
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
    from: process.env.EMAIL_FROM ?? 'noreply@pasaj.ir',
    /** Maximum number of send attempts */
    maxRetries: parseInt(process.env.EMAIL_MAX_RETRIES ?? '3', 10),
    /** Base delay in ms before the first retry */
    retryBaseDelayMs: parseInt(process.env.EMAIL_RETRY_BASE_DELAY_MS ?? '1000', 10),
    /** Maximum concurrent connections in the pool */
    poolMaxConnections: parseInt(process.env.EMAIL_POOL_MAX_CONNECTIONS ?? '5', 10),
    /** Maximum messages per connection before recycling */
    poolMaxMessages: parseInt(process.env.EMAIL_POOL_MAX_MESSAGES ?? '100', 10),
  };
});
