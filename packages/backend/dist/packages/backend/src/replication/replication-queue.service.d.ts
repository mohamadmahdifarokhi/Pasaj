import { Model } from 'mongoose';
import { Queue } from 'bull';
import { ReplicationRecordDocument } from './schemas/replication-record.schema';
import { ReplicationJobData, AddReplicationJobOptions, ReplicationQueueStats, ContentReplicationStatus, ReplicationStatus } from './replication.types';
export declare class ReplicationQueueService {
    private readonly replicationQueue;
    private readonly replicationRecordModel;
    private readonly logger;
    private static readonly PRIORITY_MAP;
    private static readonly MAX_ATTEMPTS;
    private static readonly BASE_BACKOFF_DELAY_MS;
    private static readonly NEW_CONTENT_THRESHOLD_MS;
    constructor(replicationQueue: Queue<ReplicationJobData>, replicationRecordModel: Model<ReplicationRecordDocument>);
    addToQueue(options: AddReplicationJobOptions): Promise<string>;
    updateStatus(contentId: string, direction: 'iran_to_foreign' | 'foreign_to_iran', status: ReplicationStatus, details?: {
        error?: string;
        destinationUrl?: string;
        checksumVerified?: boolean;
        processingTimeMs?: number;
    }): Promise<void>;
    getContentReplicationStatus(contentId: string): Promise<ContentReplicationStatus>;
    getPendingReplications(limit?: number): Promise<ReplicationRecordDocument[]>;
    getQueueStats(): Promise<ReplicationQueueStats>;
    getQueueLength(): Promise<number>;
    retryFailed(contentId: string, direction: 'iran_to_foreign' | 'foreign_to_iran'): Promise<boolean>;
    getUserReplicationRecords(userId: string, options?: {
        status?: ReplicationStatus;
        limit?: number;
        offset?: number;
    }): Promise<{
        records: ReplicationRecordDocument[];
        total: number;
    }>;
    private isContentNew;
    private determinePriority;
}
//# sourceMappingURL=replication-queue.service.d.ts.map