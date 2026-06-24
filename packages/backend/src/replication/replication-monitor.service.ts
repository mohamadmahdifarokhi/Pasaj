import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ReplicationQueueService } from './replication-queue.service';
import {
  ReplicationRecord,
  ReplicationRecordDocument,
} from './schemas/replication-record.schema';
import { ReplicationQueueStats } from './replication.types';
import { Cron, CronExpression } from '../utils/safe-require';

// eslint-disable-next-line @typescript-eslint/no-require-imports

/**
 * Snapshot of replication health at a point in time.
 */
export interface ReplicationHealthSnapshot {
  timestamp: Date;
  queueStats: ReplicationQueueStats;
  /** Total pending + retrying records in DB */
  pendingCount: number;
  /** Total permanently-failed records (all retries exhausted) */
  failedCount: number;
  /** Whether queue length exceeds the alert threshold */
  alertTriggered: boolean;
  /** Summary of the oldest unprocessed records */
  oldestPendingAgeMinutes: number | null;
}

/**
 * ReplicationMonitorService
 *
 * Tracks replication queue health, fires alerts when the queue exceeds
 * thresholds, and maintains audit logs of replication activity.
 *
 * - Polls every 30 seconds
 * - Alerts when queue > 1000 items (requirement 11.8)
 * - Logs replication activity for audit (requirement 11.9)
 * - Tracks error trends (requirement 11.10)
 *
 * Requirements: 11.8, 11.9, 11.10
 */
@Injectable()
export class ReplicationMonitorService {
  private readonly logger = new Logger(ReplicationMonitorService.name);

  /** Queue length threshold that triggers an alert (requirement 11.8) */
  static readonly ALERT_THRESHOLD = 1_000;

  /** How long to keep snapshots in memory (last 100) */
  private readonly snapshotHistory: ReplicationHealthSnapshot[] = [];
  private readonly MAX_SNAPSHOTS = 100;

  constructor(
    private readonly replicationQueueService: ReplicationQueueService,
    @InjectModel(ReplicationRecord.name)
    private readonly replicationRecordModel: Model<ReplicationRecordDocument>,
  ) {}

  /**
   * Periodic health check — runs every 30 seconds.
   * Requirements: 11.8, 11.9
   */
  @Cron(CronExpression.EVERY_30_SECONDS)
  async checkQueueHealth(): Promise<void> {
    try {
      const snapshot = await this.captureSnapshot();
      this.storeSnapshot(snapshot);

      if (snapshot.alertTriggered) {
        this.logger.warn(
          `REPLICATION ALERT: Queue length (${snapshot.queueStats.waiting + snapshot.queueStats.delayed}) ` +
            `exceeds threshold (${ReplicationMonitorService.ALERT_THRESHOLD}). ` +
            `Waiting: ${snapshot.queueStats.waiting}, Delayed: ${snapshot.queueStats.delayed}`,
        );
      } else {
        this.logger.debug(
          `Replication queue healthy — waiting: ${snapshot.queueStats.waiting}, ` +
            `active: ${snapshot.queueStats.active}, ` +
            `pending DB records: ${snapshot.pendingCount}`,
        );
      }

      if (snapshot.failedCount > 0) {
        this.logger.warn(
          `${snapshot.failedCount} replication record(s) have permanently failed and need attention`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Replication health check failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Capture a point-in-time health snapshot.
   * Requirements: 11.8, 11.9
   */
  async captureSnapshot(): Promise<ReplicationHealthSnapshot> {
    const [queueStats, pendingCount, failedCount, oldestPending] = await Promise.all([
      this.replicationQueueService.getQueueStats(),
      this.replicationRecordModel.countDocuments({
        status: { $in: ['pending', 'retrying', 'queued', 'in_progress'] },
      }),
      this.replicationRecordModel.countDocuments({
        status: 'failed',
      }),
      this.replicationRecordModel
        .findOne({ status: { $in: ['pending', 'retrying'] } })
        .sort({ createdAt: 1 })
        .lean<{ createdAt?: Date }>(),
    ]);

    const queueLength = queueStats.waiting + queueStats.delayed;
    const alertTriggered = queueLength >= ReplicationMonitorService.ALERT_THRESHOLD;

    let oldestPendingAgeMinutes: number | null = null;
    if (oldestPending?.createdAt) {
      oldestPendingAgeMinutes = Math.round(
        (Date.now() - new Date(oldestPending.createdAt).getTime()) / 60_000,
      );
    }

    return {
      timestamp: new Date(),
      queueStats,
      pendingCount,
      failedCount,
      alertTriggered,
      oldestPendingAgeMinutes,
    };
  }

  /**
   * Get the latest health snapshot without triggering a DB query.
   */
  getLatestSnapshot(): ReplicationHealthSnapshot | null {
    return this.snapshotHistory[this.snapshotHistory.length - 1] ?? null;
  }

  /**
   * Get the last N snapshots for trend analysis.
   */
  getSnapshotHistory(n = 10): ReplicationHealthSnapshot[] {
    return this.snapshotHistory.slice(-n);
  }

  /**
   * Write an audit log entry for a replication event.
   * Requirements: 11.9 — Maintain replication logs for audit
   */
  logReplicationEvent(event: {
    contentId: string;
    direction: 'iran_to_foreign' | 'foreign_to_iran';
    status: 'started' | 'completed' | 'failed' | 'retrying';
    details?: string;
    durationMs?: number;
  }): void {
    const emoji = {
      started: '▶',
      completed: '✓',
      failed: '✗',
      retrying: '↻',
    }[event.status];

    const msg =
      `[AUDIT] ${emoji} Replication ${event.status.toUpperCase()} — ` +
      `content=${event.contentId} dir=${event.direction}` +
      (event.durationMs !== undefined ? ` duration=${event.durationMs}ms` : '') +
      (event.details ? ` details="${event.details}"` : '');

    if (event.status === 'failed') {
      this.logger.error(msg);
    } else if (event.status === 'retrying') {
      this.logger.warn(msg);
    } else {
      this.logger.log(msg);
    }
  }

  /**
   * Get aggregated error statistics for monitoring dashboards.
   * Requirements: 11.10 — Track error trends
   */
  async getErrorStats(): Promise<{
    totalFailed: number;
    recentErrors: Array<{
      contentId: string;
      direction: string;
      error: string;
      attempts: number;
      lastAttemptAt?: Date;
    }>;
    errorRate: number;
  }> {
    const [totalFailed, totalCompleted, recentFailedRecords] = await Promise.all([
      this.replicationRecordModel.countDocuments({ status: 'failed' }),
      this.replicationRecordModel.countDocuments({ status: 'completed' }),
      this.replicationRecordModel
        .find({ status: 'failed' })
        .sort({ lastAttemptAt: -1 })
        .limit(20)
        .lean(),
    ]);

    const total = totalFailed + totalCompleted;
    const errorRate = total > 0 ? Math.round((totalFailed / total) * 100 * 10) / 10 : 0;

    const recentErrors = recentFailedRecords.map((r) => ({
      contentId: r.contentId.toString(),
      direction: r.direction,
      error: r.error || 'Unknown error',
      attempts: r.attempts,
      lastAttemptAt: r.lastAttemptAt,
    }));

    return { totalFailed, recentErrors, errorRate };
  }

  /**
   * Get a count of stale replication records (pending > 10 minutes).
   * Stale records indicate the queue processor may be stuck.
   */
  async getStaleRecordCount(): Promise<number> {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    return this.replicationRecordModel.countDocuments({
      status: 'in_progress',
      lastAttemptAt: { $lt: tenMinutesAgo },
    });
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  private storeSnapshot(snapshot: ReplicationHealthSnapshot): void {
    this.snapshotHistory.push(snapshot);
    if (this.snapshotHistory.length > this.MAX_SNAPSHOTS) {
      this.snapshotHistory.shift();
    }
  }
}
