import { ConfigService } from '@nestjs/config';
import { ServerHealthStatus, ContentSyncPayload, ReplicationJob, ReplicationResult } from './scraper.types';
export declare class ServerCommunicationService {
    private readonly configService;
    private readonly logger;
    private readonly iranClient;
    private readonly foreignClient;
    private readonly iranServerUrl;
    private readonly foreignServerUrl;
    private readonly iranApiKey;
    private readonly foreignApiKey;
    constructor(configService: ConfigService);
    checkIranServerHealth(): Promise<ServerHealthStatus>;
    checkForeignServerHealth(): Promise<ServerHealthStatus>;
    syncContentToIran(payload: ContentSyncPayload): Promise<boolean>;
    syncContentToForeign(payload: ContentSyncPayload): Promise<boolean>;
    dispatchReplicationJob(job: ReplicationJob): Promise<boolean>;
    notifyReplicationComplete(result: ReplicationResult): Promise<boolean>;
    fetchPendingJobs(): Promise<ReplicationJob[]>;
    updateImportJobProgress(jobId: string, progress: {
        completed: number;
        failed: number;
        currentItem?: string;
    }): Promise<boolean>;
    completeImportJob(jobId: string, summary: {
        total: number;
        completed: number;
        failed: number;
    }): Promise<boolean>;
    failImportJob(jobId: string, error: string): Promise<boolean>;
    dispatchInstagramImportJob(payload: {
        jobId: string;
        userId: string;
        sourceUsername: string;
        options: {
            contentTypes: ('posts' | 'reels' | 'stories')[];
            dateRange?: {
                start: Date;
                end: Date;
            };
            maxItems?: number;
            includeCarousels: boolean;
        };
    }): Promise<boolean>;
    isForeignServerAvailable(): Promise<boolean>;
    isIranServerAvailable(): Promise<boolean>;
    private createHttpClient;
    private checkServerHealth;
    private getErrorMessage;
}
//# sourceMappingURL=server-communication.service.d.ts.map