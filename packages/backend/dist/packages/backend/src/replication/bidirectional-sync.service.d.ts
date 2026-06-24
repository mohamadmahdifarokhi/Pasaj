import { ReplicationQueueService } from './replication-queue.service';
export declare class BidirectionalSyncService {
    private readonly replicationQueueService;
    private readonly logger;
    constructor(replicationQueueService: ReplicationQueueService);
    syncFromIranToForeign(params: {
        contentId: string;
        userId: string;
        fileUrl: string;
        fileName: string;
        contentType: string;
        checksumSha256: string;
        fileSize: number;
        contentCreatedAt?: Date;
        metadata?: {
            title?: string;
            type?: 'video' | 'image';
            originalSource?: 'upload' | 'instagram' | 'scrape';
        };
    }): Promise<string>;
    syncFromForeignToIran(params: {
        contentId: string;
        userId: string;
        fileUrl: string;
        fileName: string;
        contentType: string;
        checksumSha256: string;
        fileSize: number;
        contentCreatedAt?: Date;
        isHistorical?: boolean;
        metadata?: {
            title?: string;
            type?: 'video' | 'image';
            originalSource?: 'upload' | 'instagram' | 'scrape';
        };
    }): Promise<string>;
    syncBidirectional(params: {
        contentId: string;
        userId: string;
        iranFileUrl: string;
        foreignFileUrl: string;
        fileName: string;
        contentType: string;
        checksumSha256: string;
        fileSize: number;
        contentCreatedAt?: Date;
        metadata?: {
            title?: string;
            type?: 'video' | 'image';
            originalSource?: 'upload' | 'instagram' | 'scrape';
        };
    }): Promise<{
        iranToForeignJobId: string;
        foreignToIranJobId: string;
    }>;
    getReplicationStatus(contentId: string): Promise<import("./replication.types").ContentReplicationStatus>;
    retryReplication(contentId: string, direction: 'iran_to_foreign' | 'foreign_to_iran'): Promise<boolean>;
}
//# sourceMappingURL=bidirectional-sync.service.d.ts.map