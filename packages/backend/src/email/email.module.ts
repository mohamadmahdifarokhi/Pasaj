import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EmailService } from './email.service';

/**
 * EmailModule
 *
 * Provides a Nodemailer-backed email service configured via environment
 * variables.  Import this module wherever email sending is required.
 *
 * Requirements: 24.1 (email notifications)
 */
@Module({
  imports: [ConfigModule],
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}
