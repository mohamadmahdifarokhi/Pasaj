import { Model } from 'mongoose';
import { ReplicationQueueService } from './replication-queue.service';
import { ReplicationRecordDocument } from './schemas/replication-record.schema';
import { ReplicationQueueStats } from './replication.types';
export interface ReplicationHealthSnapshot {
    timestamp: Date;
    queueStats: ReplicationQueueStats;
    pendingCount: number;
    failedCount: number;
    alertTriggered: boolean;
    oldestPendingAgeMinutes: number | null;
}
export declare class ReplicationMonitorService {
    private readonly replicationQueueService;
    private readonly replicationRecordModel;
    private readonly logger;
    static readonly ALERT_THRESHOLD = 1000;
    private readonly snapshotHistory;
    private readonly MAX_SNAPSHOTS;
    constructor(replicationQueueService: ReplicationQueueService, replicationRecordModel: Model<ReplicationRecordDocument>);
    checkQueueHealth(): Promise<void>;
    captureSnapshot(): Promise<ReplicationHealthSnapshot>;
    getLatestSnapshot(): ReplicationHealthSnapshot | null;
    getSnapshotHistory(n?: number): ReplicationHealthSnapshot[];
    logReplicationEvent(event: {
        contentId: string;
        direction: 'iran_to_foreign' | 'foreign_to_iran';
        status: 'started' | 'completed' | 'failed' | 'retrying';
        details?: string;
        durationMs?: number;
    }): void;
    getErrorStats(): Promise<{
        totalFailed: number;
        recentErrors: Array<{
            contentId: string;
            direction: string;
            error: string;
            attempts: number;
            lastAttemptAt?: Date;
        }>;
        errorRate: number;
    }>;
    getStaleRecordCount(): Promise<number>;
    private storeSnapshot;
}
//# sourceMappingURL=replication-monitor.service.d.ts.map