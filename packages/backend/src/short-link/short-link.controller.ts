import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Body,
  Res,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { Response } from 'express';
import { ShortLinkService, CreateShortLinkDto } from './short-link.service';

/**
 * Controller exposing short link endpoints.
 *
 * Requirements: 8.4, 8.5, 8.6
 */
@Controller('short-links')
export class ShortLinkController {
  constructor(private readonly shortLinkService: ShortLinkService) {}

  /**
   * Create a new short link.
   *
   * POST /api/short-links
   *
   * Requirements:
   *   8.4 – Creates shortened URLs with format pasaj.ir/xxxxx
   *   8.5 – Ensures uniqueness across the platform
   */
  @Post()
  async createShortLink(@Body() dto: CreateShortLinkDto) {
    return this.shortLinkService.createShortLink(dto);
  }

  /**
   * Resolve a short link and redirect.
   *
   * GET /api/short-links/resolve/:codeOrAlias
   *
   * Requirement 8.6 – Redirect to target URL within 100 milliseconds
   */
  @Get('resolve/:codeOrAlias')
  async resolveShortLink(
    @Param('codeOrAlias') codeOrAlias: string,
    @Res() res: Response,
  ): Promise<void> {
    const targetUrl = await this.shortLinkService.resolve(codeOrAlias);
    res.redirect(HttpStatus.MOVED_PERMANENTLY, targetUrl);
  }

  /**
   * Get all short links for a user.
   *
   * GET /api/short-links/user/:userId
   */
  @Get('user/:userId')
  async getUserShortLinks(@Param('userId') userId: string) {
    if (!userId) {
      throw new BadRequestException('شناسه کاربر الزامی است');
    }
    return this.shortLinkService.getUserShortLinks(userId);
  }

  /**
   * Deactivate a short link.
   *
   * DELETE /api/short-links/:code
   */
  @Delete(':code')
  async deactivateShortLink(
    @Param('code') code: string,
    @Body('userId') userId: string,
  ) {
    if (!userId) {
      throw new BadRequestException('شناسه کاربر الزامی است');
    }
    await this.shortLinkService.deactivate(code, userId);
    return { message: 'لینک کوتاه غیرفعال شد' };
  }
}
