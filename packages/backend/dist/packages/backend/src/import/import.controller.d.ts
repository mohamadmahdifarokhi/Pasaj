import { Model } from 'mongoose';
import { InstagramImportService } from './instagram-import.service';
import { ImportBillingService } from './import-billing.service';
import { ImportJobService } from './import-job.service';
import { ImportJobDocument } from '../schemas/import-job.schema';
import { ImportBillingEstimate } from './import-billing.service';
import { InstagramSyncService } from '../scraper/instagram-sync.service';
import { RabbitMQService } from '../queue/rabbitmq.service';
import { SyncJobDocument } from '../scraper/sync-job.schema';
export declare class ImportController {
    private readonly instagramImportService;
    private readonly importBillingService;
    private readonly importJobService;
    private readonly instagramSyncService;
    private readonly rabbitMQ;
    private readonly syncJobModel;
    private readonly logger;
    constructor(instagramImportService: InstagramImportService, importBillingService: ImportBillingService, importJobService: ImportJobService, instagramSyncService: InstagramSyncService, rabbitMQ: RabbitMQService, syncJobModel: Model<SyncJobDocument>);
    initiateImport(body: {
        instagramUsername: string;
        contentTypes: ('posts' | 'reels' | 'stories')[];
        dateRange?: {
            start: string;
            end: string;
        };
        maxItems?: number;
        includeCarousels?: boolean;
        subscriptionTier: 'free' | 'starter' | 'growth' | 'enterprise';
        userId: string;
    }): Promise<{
        jobId: string;
        message: string;
    }>;
    getImportStatus(jobId: string): Promise<{
        job: Partial<ImportJobDocument>;
        progressPercentage: number;
    }>;
    listImports(userId: string, status?: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'): Promise<ImportJobDocument[]>;
    cancelImport(jobId: string): Promise<{
        cancelled: boolean;
        message: string;
    }>;
    getImportEstimate(postCountStr: string, contentTypesStr: string): Promise<ImportBillingEstimate>;
    syncInstagram(req: any, body: {
        instagramUsername?: string;
        maxPosts?: number;
    }): Promise<{
        success: boolean;
        errorCode: string;
        message: string;
        balance?: undefined;
        requiredBalance?: undefined;
        jobId?: undefined;
        status?: undefined;
        estimatedCost?: undefined;
    } | {
        success: boolean;
        errorCode: string;
        message: string;
        balance: any;
        requiredBalance: number;
        jobId?: undefined;
        status?: undefined;
        estimatedCost?: undefined;
    } | {
        success: boolean;
        jobId: any;
        message: string;
        status: any;
        errorCode?: undefined;
        balance?: undefined;
        requiredBalance?: undefined;
        estimatedCost?: undefined;
    } | {
        success: boolean;
        jobId: any;
        message: string;
        status: string;
        estimatedCost: number;
        errorCode?: undefined;
        balance?: undefined;
        requiredBalance?: undefined;
    }>;
    getSyncProgress(jobId: string, req: any): Promise<{
        success: boolean;
        message: string;
        jobId?: undefined;
        status?: undefined;
        totalPosts?: undefined;
        processedPosts?: undefined;
        importedPosts?: undefined;
        updatedPosts?: undefined;
        skippedPosts?: undefined;
        errorPosts?: undefined;
        requestsUsed?: undefined;
        totalCostIRR?: undefined;
        provider?: undefined;
        progressLog?: undefined;
        errorMessage?: undefined;
        startedAt?: undefined;
        completedAt?: undefined;
        percentage?: undefined;
    } | {
        success: boolean;
        jobId: string;
        status: any;
        totalPosts: any;
        processedPosts: any;
        importedPosts: any;
        updatedPosts: any;
        skippedPosts: any;
        errorPosts: any;
        requestsUsed: any;
        totalCostIRR: any;
        provider: any;
        progressLog: any;
        errorMessage: any;
        startedAt: any;
        completedAt: any;
        percentage: number;
        message?: undefined;
    }>;
    estimateSyncCost(req: any, maxPostsStr?: string): Promise<{
        existingPosts: any;
        maxPosts: number;
        provider: string;
        estimatedRequests: number;
        estimatedCostIRR: number;
        breakdown: {
            label: string;
            requests: number;
        }[];
    }>;
}
//# sourceMappingURL=import.controller.d.ts.map