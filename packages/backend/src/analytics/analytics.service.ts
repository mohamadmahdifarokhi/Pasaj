import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, PipelineStage } from 'mongoose';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { Request } from 'express';
import { AnalyticsEvent, AnalyticsEventDocument } from '../schemas/analytics-event.schema';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface TrackEventDto {
  type: 'view' | 'click' | 'share' | 'save' | 'product_click';
  userId: string;
  contentId?: string;
  productId?: string;
  sessionId: string;
  metadata: {
    ipAddress: string;
    userAgent: string;
    referrer?: string;
    country?: string;
    city?: string;
    device: 'mobile' | 'tablet' | 'desktop';
    browser?: string;
    os?: string;
  };
}

export interface AnalyticsSummary {
  totalViews: number;
  uniqueViews: number;
  totalClicks: number;
  totalShares: number;
  totalSaves: number;
  productClicks: number;
  engagementRate: number;
}

export interface ContentPerformance {
  contentId: string;
  views: number;
  uniqueViews: number;
  productClicks: number;
  shares: number;
  saves: number;
  ctr: number; // click-through rate
}

export interface TrafficSource {
  source: 'direct' | 'instagram' | 'telegram' | 'google' | 'other';
  count: number;
  percentage: number;
}

export interface GeoDistribution {
  country: string;
  city?: string;
  count: number;
}

export interface DailyStats {
  date: string;
  views: number;
  uniqueViews: number;
  engagements: number;
}

/**
 * AnalyticsService
 *
 * Core analytics engine for the Pasaj platform.
 * - Tracks view, click, share, save, product_click events
 * - Stores events in MongoDB with a 90-day TTL index
 * - Buffers writes through a BullMQ queue for batch processing
 * - Provides aggregated metrics for the dashboard
 *
 * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7
 */
@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    @InjectModel(AnalyticsEvent.name)
    private readonly eventModel: Model<AnalyticsEventDocument>,
    @InjectQueue('analytics-events')
    private readonly analyticsQueue: Queue,
  ) {}

  // ─── Event Tracking ────────────────────────────────────────────────────────

  /**
   * Track an analytics event.
   * Events are queued for batch processing to avoid latency impact.
   * Requirements: 9.3
   */
  async track(dto: TrackEventDto): Promise<void> {
    await this.analyticsQueue.add('track', dto, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: true,
      removeOnFail: false,
    });
    this.logger.debug(
      `Queued ${dto.type} event for user ${dto.userId}`,
    );
  }

  /**
   * Persist an event directly (called by the queue processor).
   */
  async persistEvent(dto: TrackEventDto): Promise<void> {
    await this.eventModel.create({
      type: dto.type,
      userId: new Types.ObjectId(dto.userId),
      contentId: dto.contentId ? new Types.ObjectId(dto.contentId) : undefined,
      productId: dto.productId ? new Types.ObjectId(dto.productId) : undefined,
      sessionId: dto.sessionId,
      metadata: dto.metadata,
      timestamp: new Date(),
    });
  }

  // ─── Aggregated Metrics ───────────────────────────────────────────────────

  /**
   * Get summary analytics for a user over a given number of days.
   * Requirements: 9.1, 9.2
   */
  async getSummary(userId: string, days: number = 30): Promise<AnalyticsSummary> {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const pipeline: PipelineStage[] = [
      {
        $match: {
          userId: new Types.ObjectId(userId),
          timestamp: { $gte: since },
        },
      },
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          uniqueSessions: { $addToSet: '$sessionId' },
        },
      },
    ];

    const results = await this.eventModel.aggregate(pipeline);

    const counts: Record<string, number> = {};
    const uniqueCounts: Record<string, number> = {};
    for (const r of results) {
      counts[r._id] = r.count;
      uniqueCounts[r._id] = r.uniqueSessions.length;
    }

    const totalViews = counts['view'] ?? 0;
    const uniqueViews = uniqueCounts['view'] ?? 0;
    const totalClicks = counts['click'] ?? 0;
    const productClicks = counts['product_click'] ?? 0;
    const totalShares = counts['share'] ?? 0;
    const totalSaves = counts['save'] ?? 0;

    const engagementRate =
      totalViews > 0
        ? (totalClicks + productClicks + totalShares + totalSaves) / totalViews
        : 0;

    return {
      totalViews,
      uniqueViews,
      totalClicks,
      totalShares,
      totalSaves,
      productClicks,
      engagementRate: Math.round(engagementRate * 10000) / 10000,
    };
  }

  /**
   * Get daily stats for a user over a given number of days.
   * Requirements: 9.1, 9.2
   */
  async getDailyStats(userId: string, days: number = 30): Promise<DailyStats[]> {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const pipeline: PipelineStage[] = [
      {
        $match: {
          userId: new Types.ObjectId(userId),
          timestamp: { $gte: since },
        },
      },
      {
        $group: {
          _id: {
            date: {
              $dateToString: { format: '%Y-%m-%d', date: '$timestamp' },
            },
            type: '$type',
          },
          count: { $sum: 1 },
          uniqueSessions: { $addToSet: '$sessionId' },
        },
      },
      { $sort: { '_id.date': 1 } },
    ];

    const results = await this.eventModel.aggregate(pipeline);

    // Build a map of date → stats
    const dayMap = new Map<string, DailyStats>();
    for (const r of results) {
      const date = r._id.date;
      if (!dayMap.has(date)) {
        dayMap.set(date, { date, views: 0, uniqueViews: 0, engagements: 0 });
      }
      const day = dayMap.get(date)!;
      if (r._id.type === 'view') {
        day.views += r.count;
        day.uniqueViews += r.uniqueSessions.length;
      } else {
        day.engagements += r.count;
      }
    }

    return Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  }

  /**
   * Get top performing content for a user.
   * Requirements: 9.4, 9.5
   */
  async getTopContent(
    userId: string,
    days: number = 30,
    limit: number = 10,
  ): Promise<ContentPerformance[]> {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const pipeline: PipelineStage[] = [
      {
        $match: {
          userId: new Types.ObjectId(userId),
          contentId: { $exists: true, $ne: null },
          timestamp: { $gte: since },
        },
      },
      {
        $group: {
          _id: { contentId: '$contentId', type: '$type' },
          count: { $sum: 1 },
          uniqueSessions: { $addToSet: '$sessionId' },
        },
      },
      {
        $group: {
          _id: '$_id.contentId',
          metrics: {
            $push: {
              type: '$_id.type',
              count: '$count',
              uniqueCount: { $size: '$uniqueSessions' },
            },
          },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: limit * 3 }, // Over-fetch to account for sorting
    ];

    const results = await this.eventModel.aggregate(pipeline);

    const performances: ContentPerformance[] = results.map((r: any) => {
      const metricsMap: Record<string, { count: number; uniqueCount: number }> = {};
      for (const m of r.metrics) {
        metricsMap[m.type] = m;
      }
      const views = metricsMap['view']?.count ?? 0;
      const uniqueViews = metricsMap['view']?.uniqueCount ?? 0;
      const productClicks = metricsMap['product_click']?.count ?? 0;
      const shares = metricsMap['share']?.count ?? 0;
      const saves = metricsMap['save']?.count ?? 0;
      const ctr = views > 0 ? productClicks / views : 0;

      return {
        contentId: r._id.toString(),
        views,
        uniqueViews,
        productClicks,
        shares,
        saves,
        ctr: Math.round(ctr * 10000) / 10000,
      };
    });

    // Sort by views descending
    return performances.sort((a, b) => b.views - a.views).slice(0, limit);
  }

  /**
   * Get traffic source analysis.
   * Requirements: 9.6
   */
  async getTrafficSources(
    userId: string,
    days: number = 30,
  ): Promise<TrafficSource[]> {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const pipeline: PipelineStage[] = [
      {
        $match: {
          userId: new Types.ObjectId(userId),
          type: 'view',
          timestamp: { $gte: since },
        },
      },
      {
        $addFields: {
          source: {
            $switch: {
              branches: [
                {
                  case: {
                    $or: [
                      { $eq: ['$metadata.referrer', null] },
                      { $eq: ['$metadata.referrer', ''] },
                      { $not: ['$metadata.referrer'] },
                    ],
                  },
                  then: 'direct',
                },
                {
                  case: { $regexMatch: { input: '$metadata.referrer', regex: /instagram\.com/i } },
                  then: 'instagram',
                },
                {
                  case: { $regexMatch: { input: '$metadata.referrer', regex: /t\.me|telegram/i } },
                  then: 'telegram',
                },
                {
                  case: { $regexMatch: { input: '$metadata.referrer', regex: /google\./i } },
                  then: 'google',
                },
              ],
              default: 'other',
            },
          },
        },
      },
      { $group: { _id: '$source', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ];

    const results = await this.eventModel.aggregate(pipeline);
    const total = results.reduce((sum: number, r: any) => sum + r.count, 0);

    return results.map((r: any) => ({
      source: r._id as TrafficSource['source'],
      count: r.count,
      percentage: total > 0 ? Math.round((r.count / total) * 10000) / 100 : 0,
    }));
  }

  /**
   * Get geographic distribution.
   * Requirements: 9.7
   */
  async getGeoDistribution(
    userId: string,
    days: number = 30,
    limit: number = 20,
  ): Promise<GeoDistribution[]> {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const pipeline: PipelineStage[] = [
      {
        $match: {
          userId: new Types.ObjectId(userId),
          type: 'view',
          timestamp: { $gte: since },
          'metadata.country': { $exists: true, $ne: null },
        },
      },
      {
        $group: {
          _id: { country: '$metadata.country', city: '$metadata.city' },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: limit },
    ];

    const results = await this.eventModel.aggregate(pipeline);

    return results.map((r: any) => ({
      country: r._id.country,
      city: r._id.city,
      count: r.count,
    }));
  }

  /**
   * Export analytics as CSV-ready data.
   * Requirements: 9.9
   */
  async exportCsv(
    userId: string,
    from: Date,
    to: Date,
  ): Promise<string> {
    const events = await this.eventModel
      .find({
        userId: new Types.ObjectId(userId),
        timestamp: { $gte: from, $lte: to },
      })
      .sort({ timestamp: -1 })
      .limit(10000)
      .lean();

    const headers = ['timestamp', 'type', 'contentId', 'productId', 'device', 'country', 'city', 'referrer'];
    const rows = events.map((e) => [
      e.timestamp.toISOString(),
      e.type,
      e.contentId?.toString() ?? '',
      e.productId?.toString() ?? '',
      e.metadata.device,
      e.metadata.country ?? '',
      e.metadata.city ?? '',
      e.metadata.referrer ?? '',
    ]);

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  // ─── Metadata Extraction ──────────────────────────────────────────────────

  /**
   * Extract tracking metadata from an HTTP request.
   * Requirements: 9.3, 9.7
   */
  extractMetadata(req: Request): TrackEventDto['metadata'] {
    const userAgent = req.headers['user-agent'] ?? '';
    const ipAddress =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
      req.socket?.remoteAddress ??
      '0.0.0.0';

    return {
      ipAddress,
      userAgent,
      referrer: req.headers['referer'] as string | undefined,
      device: this.detectDevice(userAgent),
      browser: this.detectBrowser(userAgent),
      os: this.detectOs(userAgent),
    };
  }

  private detectDevice(userAgent: string): 'mobile' | 'tablet' | 'desktop' {
    const ua = userAgent.toLowerCase();
    if (/tablet|ipad/.test(ua)) return 'tablet';
    if (/mobile|android|iphone/.test(ua)) return 'mobile';
    return 'desktop';
  }

  private detectBrowser(userAgent: string): string {
    if (/chrome/i.test(userAgent) && !/chromium/i.test(userAgent)) return 'Chrome';
    if (/firefox/i.test(userAgent)) return 'Firefox';
    if (/safari/i.test(userAgent) && !/chrome/i.test(userAgent)) return 'Safari';
    if (/edg/i.test(userAgent)) return 'Edge';
    return 'Other';
  }

  private detectOs(userAgent: string): string {
    if (/windows/i.test(userAgent)) return 'Windows';
    if (/mac os/i.test(userAgent) && !/iphone|ipad/i.test(userAgent)) return 'macOS';
    if (/iphone|ipad/i.test(userAgent)) return 'iOS';
    if (/android/i.test(userAgent)) return 'Android';
    if (/linux/i.test(userAgent)) return 'Linux';
    return 'Other';
  }
}
