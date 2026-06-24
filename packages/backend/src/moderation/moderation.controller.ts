import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
  DefaultValuePipe,
  ParseIntPipe,
  BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoleGuard } from '../auth/guards/admin-role.guard';
import { CsrfGuard } from '../auth/guards/csrf.guard';
import {
  ModerationService,
  FlagContentDto,
  ModerateContentDto,
  AppealDto,
} from './moderation.service';
import { ContentFilterService } from './content-filter.service';
import { ComplianceMonitorService } from './compliance-monitor.service';
import { ModerationStatus } from '../schemas/moderation.schema';
import { UserDocument } from '../schemas/user.schema';

/**
 * ModerationController
 *
 * Provides endpoints for:
 * - Visitors to flag content (public)
 * - Store owners to appeal removed content (authenticated)
 * - Admins to review and act on flagged content (admin only)
 *
 * Requirements:
 * - 21.1: Admin interface for reviewing flagged Content_Items
 * - 21.2: Allow platform administrators to remove Content_Items
 * - 21.4: Maintain audit log of all moderation actions
 * - 21.5: Allow Store_Owners to appeal content removal decisions
 * - 21.6: Reporting mechanism for visitors to flag inappropriate content
 */
@Controller('moderation')
export class ModerationController {
  constructor(
    private readonly moderationService: ModerationService,
    private readonly contentFilterService: ContentFilterService,
    private readonly complianceMonitorService: ComplianceMonitorService,
  ) {}

  // ─── Public: Flag content ─────────────────────────────────────────────────

  /**
   * Flag a content item as inappropriate.
   * Requirement 21.6: Reporting mechanism for visitors to flag inappropriate content.
   * Requirement 21.7: Auto-hide content flagged 3 times.
   *
   * POST /moderation/flag/:contentId
   */
  @Post('flag/:contentId')
  @HttpCode(HttpStatus.OK)
  async flagContent(
    @Param('contentId') contentId: string,
    @Body() body: { reason: string },
  ) {
    if (!body.reason || body.reason.trim().length === 0) {
      body.reason = 'محتوای نامناسب';
    }

    const dto: FlagContentDto = { reason: body.reason.trim() };
    const record = await this.moderationService.flagContent(contentId, dto);

    return {
      success: true,
      message: 'گزارش شما با موفقیت ثبت شد',
      flagCount: record.flagCount,
      isHidden: record.isHidden,
    };
  }

  // ─── Authenticated: Store owner appeal ───────────────────────────────────

  /**
   * Store owner submits an appeal for removed content.
   * Requirement 21.5: Allow Store_Owners to appeal content removal decisions.
   *
   * POST /moderation/appeal/:contentId
   */
  @Post('appeal/:contentId')
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async submitAppeal(
    @Param('contentId') contentId: string,
    @Body() body: { appealText: string },
    @Request() req: { user: UserDocument },
  ) {
    if (!body.appealText || body.appealText.trim().length === 0) {
      body.appealText = 'درخواست تجدیدنظر';
    }

    const dto: AppealDto = { appealText: body.appealText.trim() };
    const ownerId = (req.user as any)._id.toString();

    await this.moderationService.submitAppeal(contentId, ownerId, dto);

    return {
      success: true,
      message: 'درخواست تجدیدنظر شما با موفقیت ثبت شد',
    };
  }

  // ─── Admin: Review and moderate content ──────────────────────────────────

  /**
   * List flagged content for admin review.
   * Requirement 21.1: Admin interface for reviewing flagged Content_Items.
   *
   * GET /moderation/admin/flagged
   */
  @Get('admin/flagged')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  @HttpCode(HttpStatus.OK)
  async listFlaggedContent(
    @Query('status') status?: ModerationStatus,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page?: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit?: number,
  ) {
    return this.moderationService.listFlaggedContent({ status, page, limit });
  }

  /**
   * Get moderation statistics.
   *
   * GET /moderation/admin/stats
   */
  @Get('admin/stats')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  @HttpCode(HttpStatus.OK)
  async getModerationStats() {
    return this.moderationService.getModerationStats();
  }

  /**
   * Get a single moderation record by ID.
   *
   * GET /moderation/admin/:recordId
   */
  @Get('admin/:recordId')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  @HttpCode(HttpStatus.OK)
  async getModerationRecord(@Param('recordId') recordId: string) {
    return this.moderationService.getModerationRecord(recordId);
  }

  /**
   * Admin approves or removes flagged content.
   * Requirements:
   * - 21.2: Allow platform administrators to remove Content_Items
   * - 21.4: Maintain audit log of all moderation actions
   *
   * POST /moderation/admin/:recordId/action
   */
  @Post('admin/:recordId/action')
  @UseGuards(JwtAuthGuard, AdminRoleGuard, CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async moderateContent(
    @Param('recordId') recordId: string,
    @Body() body: { action: 'approve' | 'remove'; reason?: string; notes?: string },
    @Request() req: { user: UserDocument },
  ) {
    if (!body.action || !['approve', 'remove'].includes(body.action)) {
      throw new Error('عملیات نامعتبر است');
    }

    const dto: ModerateContentDto = {
      action: body.action,
      reason: body.reason,
      notes: body.notes,
    };

    const adminId = (req.user as any)._id.toString();
    const record = await this.moderationService.moderateContent(recordId, adminId, dto);

    return {
      success: true,
      message:
        body.action === 'remove'
          ? 'محتوا با موفقیت حذف شد'
          : 'محتوا تأیید و بازگردانده شد',
      status: record.status,
    };
  }

  /**
   * Admin resolves an appeal.
   * Requirement 21.5: Allow Store_Owners to appeal content removal decisions.
   *
   * POST /moderation/admin/:recordId/resolve-appeal
   */
  @Post('admin/:recordId/resolve-appeal')
  @UseGuards(JwtAuthGuard, AdminRoleGuard, CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async resolveAppeal(
    @Param('recordId') recordId: string,
    @Body() body: { approved: boolean; notes?: string },
    @Request() req: { user: UserDocument },
  ) {
    if (typeof body.approved !== 'boolean') {
      throw new Error('وضعیت تجدیدنظر الزامی است');
    }

    const adminId = (req.user as any)._id.toString();
    const record = await this.moderationService.resolveAppeal(
      recordId,
      adminId,
      body.approved,
      body.notes,
    );

    return {
      success: true,
      message: body.approved
        ? 'تجدیدنظر تأیید شد و محتوا بازگردانده شد'
        : 'تجدیدنظر رد شد',
      status: record.status,
    };
  }

  // ─── 19.5: Keyword filter admin endpoints ─────────────────────────────────

  /**
   * Scan a specific content item against the keyword filter.
   * Requirement 21.9
   *
   * POST /moderation/admin/filter/scan/:contentId
   */
  @Post('admin/filter/scan/:contentId')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  @HttpCode(HttpStatus.OK)
  async scanContent(@Param('contentId') contentId: string) {
    const result = await this.contentFilterService.scanContent(contentId);
    return result;
  }

  /**
   * Check arbitrary text against the keyword filter.
   * Requirement 21.9
   *
   * POST /moderation/admin/filter/check
   */
  @Post('admin/filter/check')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  @HttpCode(HttpStatus.OK)
  async checkText(@Body() body: { text: string }) {
    if (!body.text) throw new BadRequestException('متن الزامی است');
    return this.contentFilterService.checkText(body.text);
  }

  /**
   * Get the current keyword blocklist.
   * Requirement 21.9
   *
   * GET /moderation/admin/filter/keywords
   */
  @Get('admin/filter/keywords')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async getKeywords() {
    return { keywords: this.contentFilterService.getKeywords() };
  }

  /**
   * Add a keyword to the blocklist.
   * Requirement 21.9
   *
   * POST /moderation/admin/filter/keywords
   */
  @Post('admin/filter/keywords')
  @UseGuards(JwtAuthGuard, AdminRoleGuard, CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async addKeyword(@Body() body: { keyword: string }) {
    if (!body.keyword?.trim()) throw new BadRequestException('کلمه کلیدی الزامی است');
    this.contentFilterService.addKeyword(body.keyword.trim());
    return { message: 'کلمه کلیدی اضافه شد', keywords: this.contentFilterService.getKeywords() };
  }

  /**
   * Remove a keyword from the blocklist.
   * Requirement 21.9
   *
   * DELETE /moderation/admin/filter/keywords/:keyword
   */
  @Delete('admin/filter/keywords/:keyword')
  @UseGuards(JwtAuthGuard, AdminRoleGuard, CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async removeKeyword(@Param('keyword') keyword: string) {
    this.contentFilterService.removeKeyword(keyword);
    return { message: 'کلمه کلیدی حذف شد', keywords: this.contentFilterService.getKeywords() };
  }

  // ─── 19.6: Compliance monitoring endpoints ────────────────────────────────

  /**
   * Get full compliance metrics.
   * Requirement 21.10
   *
   * GET /moderation/admin/compliance/metrics
   */
  @Get('admin/compliance/metrics')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async getComplianceMetrics() {
    return this.complianceMonitorService.getMetrics();
  }

  /**
   * Get a quick compliance summary (is everything within SLA?).
   * Requirement 21.10
   *
   * GET /moderation/admin/compliance/summary
   */
  @Get('admin/compliance/summary')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async getComplianceSummary() {
    return this.complianceMonitorService.getComplianceSummary();
  }

  /**
   * Get items overdue for review (> 24 hours pending).
   * Requirement 21.8, 21.10
   *
   * GET /moderation/admin/compliance/overdue
   */
  @Get('admin/compliance/overdue')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async getOverdueItems() {
    const ids = await this.complianceMonitorService.getOverdueItems();
    return { overdue: ids, count: ids.length };
  }
}
