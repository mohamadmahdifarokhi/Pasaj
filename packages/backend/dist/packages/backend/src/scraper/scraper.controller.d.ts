import { ConfigService } from '@nestjs/config';
import { ScraperService } from './scraper.service';
import { ServerCommunicationService } from './server-communication.service';
import { ImportJobService } from '../import/import-job.service';
import { ContentSyncPayload, ReplicationJob, ReplicationResult } from './scraper.types';
export declare class ScraperController {
    private readonly scraperService;
    private readonly serverCommunicationService;
    private readonly configService;
    private readonly importJobService;
    private readonly logger;
    constructor(scraperService: ScraperService, serverCommunicationService: ServerCommunicationService, configService: ConfigService, importJobService: ImportJobService);
    receiveContentSync(apiKey: string, payload: ContentSyncPayload): Promise<{
        success: boolean;
        message: string;
    }>;
    receiveReplicationJob(apiKey: string, job: ReplicationJob): Promise<{
        accepted: boolean;
        jobId: string;
    }>;
    receiveReplicationComplete(apiKey: string, result: ReplicationResult): Promise<{
        received: boolean;
    }>;
    getPendingJobs(apiKey: string): Promise<ReplicationJob[]>;
    updateImportJobProgress(apiKey: string, jobId: string, progress: {
        completed: number;
        failed: number;
        currentItem?: string;
    }): Promise<{
        updated: boolean;
    }>;
    completeImportJob(apiKey: string, jobId: string, summary: {
        total: number;
        completed: number;
        failed: number;
    }): Promise<{
        updated: boolean;
    }>;
    failImportJob(apiKey: string, jobId: string, body: {
        error: string;
    }): Promise<{
        updated: boolean;
    }>;
    receiveInstagramImportJob(apiKey: string, payload: {
        jobId: string;
        userId: string;
        sourceUsername: string;
        options: {
            contentTypes: ('posts' | 'reels' | 'stories')[];
            dateRange?: {
                start: string;
                end: string;
            };
            maxItems?: number;
            includeCarousels: boolean;
        };
    }): Promise<{
        accepted: boolean;
        jobId: string;
    }>;
    getHealth(): {
        status: string;
        server: string;
        timestamp: string;
    };
    private validateInternalApiKey;
}
//# sourceMappingURL=scraper.controller.d.ts.map