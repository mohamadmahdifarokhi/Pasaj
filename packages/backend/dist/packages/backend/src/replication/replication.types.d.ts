export type ReplicationStatus = 'pending' | 'queued' | 'in_progress' | 'completed' | 'failed' | 'retrying';
export type ReplicationPriority = 'critical' | 'high' | 'normal' | 'low';
export type ReplicationDirection = 'iran_to_foreign' | 'foreign_to_iran';
export interface ReplicationJobData {
    contentId: string;
    userId: string;
    direction: ReplicationDirection;
    sourceFileUrl: string;
    fileName: string;
    contentType: string;
    checksumSha256: string;
    fileSize: number;
    priority: ReplicationPriority;
    isNewContent: boolean;
    contentCreatedAt: Date;
    attemptCount: number;
    maxAttempts: number;
    metadata?: {
        title?: string;
        type?: 'video' | 'image';
        originalSource?: 'upload' | 'instagram' | 'scrape';
    };
}
export interface ReplicationJobResult {
    success: boolean;
    contentId: string;
    direction: ReplicationDirection;
    destinationUrl?: string;
    checksumVerified: boolean;
    processingTimeMs: number;
    error?: string;
}
export interface AddReplicationJobOptions {
    contentId: string;
    userId: string;
    direction: ReplicationDirection;
    sourceFileUrl: string;
    fileName: string;
    contentType: string;
    checksumSha256: string;
    fileSize: number;
    isNewContent?: boolean;
    contentCreatedAt?: Date;
    metadata?: {
        title?: string;
        type?: 'video' | 'image';
        originalSource?: 'upload' | 'instagram' | 'scrape';
    };
}
export interface ReplicationQueueStats {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    totalProcessed: number;
}
export interface ContentReplicationStatus {
    contentId: string;
    iranToForeign: {
        status: ReplicationStatus;
        lastAttemptAt?: Date;
        completedAt?: Date;
        error?: string;
        attempts: number;
    };
    foreignToIran: {
        status: ReplicationStatus;
        lastAttemptAt?: Date;
        completedAt?: Date;
        error?: string;
        attempts: number;
    };
}
//# sourceMappingURL=replication.types.d.ts.map