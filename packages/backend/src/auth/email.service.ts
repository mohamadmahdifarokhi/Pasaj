import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailService as CoreEmailService } from '../email/email.service';

/**
 * Auth Email Service
 *
 * Thin wrapper around the core EmailService that provides auth-specific
 * email sending methods (confirmation, password reset).
 *
 * Delegates all actual sending to the Nodemailer-backed CoreEmailService so
 * that SMTP configuration, retry logic, and Persian/RTL templates are
 * centralised in one place.
 *
 * Requirements: 1.4 (confirmation email), 19.5 (password reset email)
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly coreEmailService: CoreEmailService,
  ) {}

  /**
   * Send a registration confirmation email in Persian.
   *
   * Requirement 1.4: Send confirmation email within 60 seconds of registration.
   */
  async sendConfirmationEmail(email: string, username: string): Promise<void> {
    const result = await this.coreEmailService.sendConfirmationEmail(email, username);

    if (!result.accepted) {
      this.logger.error(
        `Failed to send confirmation email to ${email}: ${result.error}`,
      );
      // Non-blocking – registration should still succeed even if email fails
    } else {
      this.logger.log(
        `Confirmation email sent to ${email} (messageId=${result.messageId})`,
      );
    }
  }

  /**
   * Send a password-reset email in Persian.
   *
   * Requirement 19.5: Password reset functionality via email verification.
   */
  async sendPasswordResetEmail(email: string, resetToken: string): Promise<void> {
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const resetUrl = `${frontendUrl}/auth/reset-password?token=${resetToken}`;

    const result = await this.coreEmailService.sendPasswordResetEmail(email, resetUrl);

    if (!result.accepted) {
      this.logger.error(
        `Failed to send password reset email to ${email}: ${result.error}`,
      );
      throw new Error(`Failed to send password reset email: ${result.error}`);
    } else {
      this.logger.log(
        `Password reset email sent to ${email} (messageId=${result.messageId})`,
      );
    }
  }
}
