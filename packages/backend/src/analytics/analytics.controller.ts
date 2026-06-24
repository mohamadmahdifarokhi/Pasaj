import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  Param,
  Req,
  HttpCode,
  HttpStatus,
  Res,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AnalyticsService, TrackEventDto } from './analytics.service';

/**
 * Analytics API Controller
 *
 * Exposes endpoints for:
 * - Tracking events (view, click, share, save, product_click)
 * - Retrieving aggregated metrics for the dashboard
 * - Exporting analytics data as CSV
 *
 * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.9
 */
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  /**
   * POST /api/analytics/track
   * Track an analytics event.
   * Requirements: 9.3
   */
  @Post('track')
  @HttpCode(HttpStatus.ACCEPTED)
  async track(
    @Body() body: Omit<TrackEventDto, 'metadata'> & { metadata?: Partial<TrackEventDto['metadata']> },
    @Req() req: Request,
  ) {
    const extractedMetadata = this.analyticsService.extractMetadata(req);
    const metadata: TrackEventDto['metadata'] = {
      ...extractedMetadata,
      ...(body.metadata ?? {}),
      // Ensure required fields are present
      ipAddress: body.metadata?.ipAddress ?? extractedMetadata.ipAddress,
      userAgent: body.metadata?.userAgent ?? extractedMetadata.userAgent,
      device: body.metadata?.device ?? extractedMetadata.device,
    };

    await this.analyticsService.track({
      type: body.type,
      userId: body.userId,
      contentId: body.contentId,
      productId: body.productId,
      sessionId: body.sessionId,
      metadata,
    });

    return { ok: true };
  }

  /**
   * GET /api/analytics/:userId/summary
   * Summary metrics for a user's dashboard.
   * Requirements: 9.1, 9.2
   */
  @Get(':userId/summary')
  async getSummary(
    @Param('userId') userId: string,
    @Query('days') days: string = '30',
  ) {
    const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
    return this.analyticsService.getSummary(userId, daysNum);
  }

  /**
   * GET /api/analytics/:userId/daily
   * Daily stats for chart rendering.
   * Requirements: 9.1, 9.2
   */
  @Get(':userId/daily')
  async getDailyStats(
    @Param('userId') userId: string,
    @Query('days') days: string = '30',
  ) {
    const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
    return this.analyticsService.getDailyStats(userId, daysNum);
  }

  /**
   * GET /api/analytics/:userId/top-content
   * Top performing content items.
   * Requirements: 9.4, 9.5
   */
  @Get(':userId/top-content')
  async getTopContent(
    @Param('userId') userId: string,
    @Query('days') days: string = '30',
    @Query('limit') limit: string = '10',
  ) {
    const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 50);
    return this.analyticsService.getTopContent(userId, daysNum, limitNum);
  }

  /**
   * GET /api/analytics/:userId/traffic-sources
   * Traffic source breakdown (direct, Instagram, Telegram, Google, other).
   * Requirements: 9.6
   */
  @Get(':userId/traffic-sources')
  async getTrafficSources(
    @Param('userId') userId: string,
    @Query('days') days: string = '30',
  ) {
    const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
    return this.analyticsService.getTrafficSources(userId, daysNum);
  }

  /**
   * GET /api/analytics/:userId/geo
   * Geographic visitor distribution.
   * Requirements: 9.7
   */
  @Get(':userId/geo')
  async getGeoDistribution(
    @Param('userId') userId: string,
    @Query('days') days: string = '30',
  ) {
    const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
    return this.analyticsService.getGeoDistribution(userId, daysNum);
  }

  /**
   * GET /api/analytics/:userId/export
   * Export analytics as CSV with date range selection.
   * Requirements: 9.9
   */
  @Get(':userId/export')
  async exportCsv(
    @Param('userId') userId: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @Res() res: Response,
  ) {
    const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const toDate = to ? new Date(to) : new Date();

    const csv = await this.analyticsService.exportCsv(userId, fromDate, toDate);

    res
      .status(HttpStatus.OK)
      .set({
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="analytics-${userId}-${fromDate.toISOString().slice(0, 10)}.csv"`,
      })
      .send(csv);
  }
}
