import { registerAs } from '@nestjs/config';

/**
 * SMS configuration factory.
 *
 * Centralizes SMS/OTP-related environment variables into a typed config
 * namespace. Access via ConfigService.get('sms.provider'), etc.
 *
 * Supported providers:
 *   - 'kavenegar' : Kavenegar (https://kavenegar.com) — popular Iranian SMS gateway
 *   - 'console'   : No real SMS; logs the code to the server console (dev/default)
 *
 * Environment variables:
 *   SMS_PROVIDER          – 'kavenegar' | 'console' (default: console)
 *   KAVENEGAR_API_KEY     – Kavenegar API key
 *   KAVENEGAR_SENDER      – Sender line number (optional for OTP lookup)
 *   KAVENEGAR_OTP_TEMPLATE– Kavenegar verify-lookup template name for OTP
 *   OTP_TTL_SECONDS       – OTP lifetime in seconds (default: 300 = 5 min)
 *   OTP_LENGTH            – number of digits in the OTP (default: 6)
 *   OTP_MAX_ATTEMPTS      – max verify attempts before invalidation (default: 5)
 *   OTP_RESEND_COOLDOWN_SECONDS – min seconds between sends (default: 60)
 *
 * Requirements: phone/email OTP verification.
 */
export default registerAs('sms', () => ({
  provider: (process.env.SMS_PROVIDER ?? 'console').toLowerCase(),
  kavenegar: {
    apiKey: process.env.KAVENEGAR_API_KEY ?? '',
    sender: process.env.KAVENEGAR_SENDER ?? '',
    otpTemplate: process.env.KAVENEGAR_OTP_TEMPLATE ?? 'pasaj-otp',
  },
  otp: {
    ttlSeconds: parseInt(process.env.OTP_TTL_SECONDS ?? '300', 10),
    length: parseInt(process.env.OTP_LENGTH ?? '6', 10),
    maxAttempts: parseInt(process.env.OTP_MAX_ATTEMPTS ?? '5', 10),
    resendCooldownSeconds: parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS ?? '60', 10),
  },
}));
