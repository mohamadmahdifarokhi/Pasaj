import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  BadRequestException,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { ClaimService } from './claim.service';
import { ReferralService } from './referral.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoleGuard } from '../auth/guards/admin-role.guard';
import { ClaimLead } from '../schemas/claim-lead.schema';

@Controller('marketing')
export class MarketingController {
  constructor(
    private readonly claimService: ClaimService,
    private readonly referralService: ReferralService,
  ) {}

  // ─── Public claim endpoints ──────────────────────────────────────────────

  /** GET /api/marketing/claim/:code — public lookup for the claim landing page */
  @Get('claim/:code')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async getClaim(@Param('code') code: string, @Query('token') token?: string) {
    return this.claimService.getClaimByCode(code, token);
  }

  /** POST /api/marketing/claim/:code — owner activates their store */
  @Post('claim/:code')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 900000 } }) // 5 attempts / 15 min
  async claim(
    @Param('code') code: string,
    @Body()
    body: {
      token?: string;
      email: string;
      password: string;
      phone: string;
      referralCode?: string;
    },
  ) {
    if (!body?.email || !body?.password || !body?.phone) {
      throw new BadRequestException('ایمیل، رمز عبور و شماره تلفن الزامی است');
    }
    if (body.password.length < 8) {
      throw new BadRequestException('رمز عبور باید حداقل ۸ کاراکتر باشد');
    }
    return this.claimService.claimStore({
      claimCode: code,
      token: body.token,
      email: body.email,
      password: body.password,
      phone: body.phone,
      referralCode: body.referralCode,
    });
  }

  // ─── Referral endpoints (authenticated) ──────────────────────────────────

  /** GET /api/marketing/referral/me — current user's referral code + stats */
  @Get('referral/me')
  @UseGuards(JwtAuthGuard)
  async myReferral(@Req() req: Request & { user: any }) {
    const userId = req.user.userId || req.user._id?.toString();
    return this.referralService.getUserReferralStats(userId);
  }

  /** GET /api/marketing/referral/leaderboard — top referrers */
  @Get('referral/leaderboard')
  @UseGuards(JwtAuthGuard)
  async leaderboard(
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.referralService.getLeaderboard(Math.min(limit, 100));
  }

  /**
   * POST /api/marketing/referral/apply — attach a referral code to the current
   * (newly-registered) user. Call right after signup. Idempotent per user.
   */
  @Post('referral/apply')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 600000 } })
  async applyReferral(
    @Req() req: Request & { user: any },
    @Body() body: { code: string },
  ) {
    if (!body?.code) throw new BadRequestException('کد دعوت الزامی است');
    const userId = req.user.userId || req.user._id?.toString();
    const event = await this.referralService.recordSignup(body.code, userId);
    return { applied: !!event, status: event?.status ?? null };
  }

  // ─── Admin endpoints ──────────────────────────────────────────────────────

  /** POST /api/marketing/admin/preview — build a claimable preview for a handle */
  @Post('admin/preview')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async buildPreview(
    @Req() req: Request & { user: any },
    @Body() body: { instagramUsername: string; note?: string },
  ) {
    if (!body?.instagramUsername) {
      throw new BadRequestException('نام کاربری اینستاگرام الزامی است');
    }
    const adminId = req.user.userId || req.user._id?.toString();
    const lead = await this.claimService.buildPreview(body.instagramUsername, {
      createdBy: adminId,
      source: 'admin',
      note: body.note,
    });
    return {
      instagramUsername: lead.instagramUsername,
      status: lead.status,
      storefrontSlug: lead.storefrontSlug,
      claimCode: lead.claimCode,
      shortLinkCode: lead.shortLinkCode,
      previewContentCount: lead.previewContentCount,
      outreachMessage: lead.outreachMessage,
      welcomeCreditIRR: lead.welcomeCreditIRR,
    };
  }

  /** GET /api/marketing/admin/leads — list leads with optional status filter */
  @Get('admin/leads')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async listLeads(
    @Query('status') status: ClaimLead['status'] | undefined,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.claimService.listLeads(status, page, Math.min(limit, 100));
  }

  /** GET /api/marketing/admin/funnel — funnel + conversion stats */
  @Get('admin/funnel')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async funnel() {
    return this.claimService.getFunnelStats();
  }

  /** POST /api/marketing/admin/leads/:id/contacted — mark outreach sent */
  @Post('admin/leads/:id/contacted')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async markContacted(
    @Param('id') id: string,
    @Body() body: { channel?: ClaimLead['outreachChannel'] },
  ) {
    return this.claimService.markContacted(id, body?.channel || 'manual');
  }

  /** GET /api/marketing/admin/config — read marketing config */
  @Get('admin/config')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async getConfig() {
    return this.claimService.getConfig();
  }

  /** POST /api/marketing/admin/config — update marketing config */
  @Post('admin/config')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async updateConfig(@Body() body: any) {
    const config = await this.claimService.getConfig();
    const allowed = [
      'claimWelcomeCreditIRR',
      'signupWelcomeCreditIRR',
      'referrerRewardIRR',
      'referredRewardIRR',
      'previewPostCount',
      'claimTokenTtlHours',
      'claimEnabled',
      'referralEnabled',
      'maxDailyPreviewBuilds',
    ];
    for (const key of allowed) {
      if (body[key] !== undefined) (config as any)[key] = body[key];
    }
    await config.save();
    return config;
  }
}
