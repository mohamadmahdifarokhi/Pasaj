import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Cron, CronExpression } from '../utils/safe-require';
import {
  ModerationRecord,
  ModerationDocument,
  ModerationStatus,
} from '../schemas/moderation.schema';

export interface ComplianceMetrics {
  /** Total content items flagged (all time) */
  totalFlagged: number;
  /** Items currently pending review */
  pendingReview: number;
  /** Items auto-hidden by system (≥3 flags, not yet reviewed) */
  autoHidden: number;
  /** Items removed by admins */
  removed: number;
  /** Items approved after review */
  approved: number;
  /** Items under appeal */
  appealed: number;
  /** Items reviewed within 24h SLA */
  reviewedWithin24h: number;
  /** Average review time in hours */
  avgReviewTimeHours: number;
  /** Percentage of flagged items reviewed within 24h */
  sla24hComplianceRate: number;
  /** Generated at timestamp */
  generatedAt: Date;
}

/**
 * ComplianceMonitorService
 *
 * Tracks moderation metrics to ensure compliance with Iranian regulations
 * and the platform's 24-hour review SLA (Requirement 21.8).
 *
 * Provides:
 * - Hourly automated SLA alerts for overdue reviews
 * - On-demand metrics for the admin dashboard
 * - Compliance rate calculation
 *
 * Requirements: 21.8, 21.10
 */
@Injectable()
export class ComplianceMonitorService {
  private readonly logger = new Logger(ComplianceMonitorService.name);

  /** SLA target for reviewing flagged content (hours) */
  static readonly REVIEW_SLA_HOURS = 24;

  constructor(
    @InjectModel(ModerationRecord.name)
    private readonly moderationModel: Model<ModerationDocument>,
  ) {}

  // ─── Scheduled checks ────────────────────────────────────────────────────

  /**
   * Hourly check for items that have exceeded the 24-hour review SLA.
   * Logs warnings for overdue items so ops can respond quickly.
   *
   * Requirements: 21.8, 21.10
   */
  @Cron(CronExpression.EVERY_HOUR)
  async checkSlaCompliance(): Promise<void> {
    try {
      const overdue = await this.getOverdueItems();
      if (overdue.length > 0) {
        this.logger.warn(
          `SLA ALERT: ${overdue.length} flagged item(s) have been pending review for >24 hours. IDs: ${overdue.slice(0, 5).join(', ')}${overdue.length > 5 ? '...' : ''}`,
        );
      } else {
        this.logger.debug('SLA check: all flagged items within 24-hour review window');
      }
    } catch (error: any) {
      this.logger.error('SLA compliance check failed', error?.message);
    }
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  /**
   * Compute current compliance metrics.
   * Requirements: 21.10
   */
  async getMetrics(): Promise<ComplianceMetrics> {
    const now = new Date();
    const slaDeadline = new Date(
      now.getTime() - ComplianceMonitorService.REVIEW_SLA_HOURS * 60 * 60 * 1000,
    );

    const [
      totalFlagged,
      pendingReview,
      autoHidden,
      removed,
      approved,
      appealed,
      reviewedItems,
    ] = await Promise.all([
      this.moderationModel.countDocuments({}),
      this.moderationModel.countDocuments({ status: ModerationStatus.PENDING }),
      this.moderationModel.countDocuments({
        status: ModerationStatus.PENDING,
        isHidden: true,
      }),
      this.moderationModel.countDocuments({ status: ModerationStatus.REMOVED }),
      this.moderationModel.countDocuments({ status: ModerationStatus.APPROVED }),
      this.moderationModel.countDocuments({ status: ModerationStatus.APPEALED }),
      // Items reviewed (approved or removed) and their review times
      this.moderationModel
        .find({
          status: { $in: [ModerationStatus.APPROVED, ModerationStatus.REMOVED] },
          moderatedAt: { $exists: true },
          createdAt: { $exists: true },
        })
        .select('createdAt moderatedAt')
        .lean(),
    ]);

    // Calculate review time metrics
    let reviewedWithin24h = 0;
    let totalReviewTimeMs = 0;

    for (const item of reviewedItems) {
      if (!item.createdAt || !item.moderatedAt) continue;
      const reviewTimeMs =
        new Date(item.moderatedAt).getTime() - new Date(item.createdAt).getTime();
      totalReviewTimeMs += reviewTimeMs;

      const reviewTimeHours = reviewTimeMs / (1000 * 60 * 60);
      if (reviewTimeHours <= ComplianceMonitorService.REVIEW_SLA_HOURS) {
        reviewedWithin24h++;
      }
    }

    const avgReviewTimeHours =
      reviewedItems.length > 0
        ? totalReviewTimeMs / reviewedItems.length / (1000 * 60 * 60)
        : 0;

    const sla24hComplianceRate =
      reviewedItems.length > 0
        ? (reviewedWithin24h / reviewedItems.length) * 100
        : 100; // 100% if nothing reviewed yet

    return {
      totalFlagged,
      pendingReview,
      autoHidden,
      removed,
      approved,
      appealed,
      reviewedWithin24h,
      avgReviewTimeHours: Math.round(avgReviewTimeHours * 100) / 100,
      sla24hComplianceRate: Math.round(sla24hComplianceRate * 100) / 100,
      generatedAt: now,
    };
  }

  /**
   * Get content items that have exceeded the 24-hour review SLA.
   * Requirements: 21.8, 21.10
   */
  async getOverdueItems(): Promise<string[]> {
    const deadline = new Date(
      Date.now() -
        ComplianceMonitorService.REVIEW_SLA_HOURS * 60 * 60 * 1000,
    );

    const overdue = await this.moderationModel
      .find({
        status: ModerationStatus.PENDING,
        createdAt: { $lt: deadline },
      })
      .select('_id')
      .lean();

    return overdue.map((r: any) => r._id.toString());
  }

  /**
   * Get a short compliance summary (for dashboards / health checks).
   * Requirements: 21.10
   */
  async getComplianceSummary(): Promise<{
    isCompliant: boolean;
    overdueCount: number;
    pendingCount: number;
    slaRate: number;
    message: string;
  }> {
    const [metrics, overdue] = await Promise.all([
      this.getMetrics(),
      this.getOverdueItems(),
    ]);

    const isCompliant = overdue.length === 0;

    return {
      isCompliant,
      overdueCount: overdue.length,
      pendingCount: metrics.pendingReview,
      slaRate: metrics.sla24hComplianceRate,
      message: isCompliant
        ? 'تمامی محتوای گزارش‌شده در مهلت مقرر بررسی شده است'
        : `${overdue.length} مورد محتوا از مهلت ۲۴ ساعته بررسی گذشته است`,
    };
  }
}
