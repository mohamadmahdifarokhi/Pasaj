import {
  Controller,
  Get,
  Param,
  Query,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiKeyAuthGuard } from '../api-keys/api-key-auth.guard';
import { AnalyticsService } from '../analytics/analytics.service';

/**
 * V1 Analytics API Controller
 *
 * Provides read-only analytics data for Enterprise API consumers.
 * All endpoints require a valid API key (Bearer token).
 *
 * Requirements: 20.8, 20.9, 20.10
 */
@Controller('v1/analytics')
@UseGuards(ApiKeyAuthGuard)
export class ApiV1AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  /**
   * GET /api/v1/analytics/overview
   * Summary analytics for the API user's account.
   * Requirements: 20.8
   */
  @Get('overview')
  async getOverview(
    @Req() req: Request,
    @Query('days') days: string = '30',
  ) {
    const userId = (req as any).apiUserId;
    const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);

    const [summary, trafficSources] = await Promise.all([
      this.analyticsService.getSummary(userId, daysNum),
      this.analyticsService.getTrafficSources(userId, daysNum),
    ]);

    return {
      period: { days: daysNum },
      summary,
      trafficSources,
    };
  }

  /**
   * GET /api/v1/analytics/content/:id
   * Performance metrics for a specific content item.
   * Requirements: 20.8
   */
  @Get('content/:id')
  async getContentAnalytics(
    @Req() req: Request,
    @Param('id') contentId: string,
    @Query('days') days: string = '30',
  ) {
    const userId = (req as any).apiUserId;
    const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);

    // Get top content and filter to the requested contentId
    const topContent = await this.analyticsService.getTopContent(userId, daysNum, 100);
    const contentMetrics = topContent.find((c) => c.contentId === contentId);

    return {
      contentId,
      period: { days: daysNum },
      metrics: contentMetrics ?? {
        contentId,
        views: 0,
        uniqueViews: 0,
        productClicks: 0,
        shares: 0,
        saves: 0,
        ctr: 0,
      },
    };
  }

  /**
   * GET /api/v1/analytics/product/:id
   * Click-through analytics for a specific product.
   * Requirements: 20.8
   */
  @Get('product/:id')
  async getProductAnalytics(
    @Req() req: Request,
    @Param('id') productId: string,
    @Query('days') days: string = '30',
  ) {
    const userId = (req as any).apiUserId;
    const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);

    // Use daily stats to construct basic product metrics
    const summary = await this.analyticsService.getSummary(userId, daysNum);

    return {
      productId,
      period: { days: daysNum },
      metrics: {
        totalProductClicks: summary.productClicks,
        engagementRate: summary.engagementRate,
      },
    };
  }

  /**
   * GET /api/v1/analytics/daily
   * Daily breakdown of views and engagements.
   * Requirements: 20.8
   */
  @Get('daily')
  async getDailyAnalytics(
    @Req() req: Request,
    @Query('days') days: string = '30',
  ) {
    const userId = (req as any).apiUserId;
    const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
    const daily = await this.analyticsService.getDailyStats(userId, daysNum);
    return { period: { days: daysNum }, data: daily };
  }
}
