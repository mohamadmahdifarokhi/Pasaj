import { registerAs } from '@nestjs/config';

/**
 * Bale bot configuration factory.
 *
 * Bale (https://bale.ai) is an Iranian messenger with a Telegram-compatible
 * Bot API hosted at https://tapi.bale.ai/bot<token>/<method>.
 *
 * Environment variables:
 *   BALE_BOT_TOKEN     – Bot token from @botfather on Bale
 *   BALE_WEBHOOK_SECRET– Shared secret to authenticate incoming webhook calls
 *   BALE_API_BASE      – Override API base (default: https://tapi.bale.ai)
 *
 * Requirements: social account verification via Bale bot.
 */
export default registerAs('bale', () => ({
  botToken: process.env.BALE_BOT_TOKEN ?? '',
  webhookSecret: process.env.BALE_WEBHOOK_SECRET ?? '',
  apiBase: process.env.BALE_API_BASE ?? 'https://tapi.bale.ai',
}));
