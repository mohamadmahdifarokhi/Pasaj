import {
  Controller,
  Post,
  Body,
  Headers,
  Query,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { BaleBotService, BaleUpdate } from './bale-bot.service';

/**
 * BaleWebhookController
 *
 * Public webhook endpoint that Bale calls with bot updates. Authenticated via
 * a shared secret passed either as a header (x-bale-secret) or query param
 * (?secret=) since Bale's setWebhook supports a secret path/param.
 *
 * Configure on Bale with:
 *   setWebhook url=https://<host>/api/auth/bale/webhook?secret=<BALE_WEBHOOK_SECRET>
 *
 * Requirements: Bale social verification (auto code matching).
 */
@Controller('auth/bale')
export class BaleWebhookController {
  constructor(private readonly baleBotService: BaleBotService) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  async webhook(
    @Body() update: BaleUpdate,
    @Headers('x-bale-secret') headerSecret?: string,
    @Query('secret') querySecret?: string,
  ) {
    const provided = headerSecret || querySecret;
    if (!this.baleBotService.validateWebhookSecret(provided)) {
      throw new UnauthorizedException('Invalid webhook secret');
    }

    // Always return 200 so Bale doesn't retry endlessly; report result in body.
    const result = await this.baleBotService.handleUpdate(update || {});
    return { ok: true, ...result };
  }
}
