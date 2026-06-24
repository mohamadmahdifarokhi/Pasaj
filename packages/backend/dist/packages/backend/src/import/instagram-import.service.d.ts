import { Queue } from 'bull';
import { ImportJobService } from './import-job.service';
import { ImportJobDocument } from '../schemas/import-job.schema';
export declare class InstagramImportService {
    private readonly importJobService;
    private readonly importQueue;
    private readonly logger;
    constructor(importJobService: ImportJobService, importQueue: Queue);
    initiateImport(userId: string, instagramUsername: string, options: {
        contentTypes: ('posts' | 'reels' | 'stories')[];
        dateRange?: {
            start: Date;
            end: Date;
        };
        maxItems?: number;
        includeCarousels?: boolean;
    }, subscriptionTier: 'free' | 'starter' | 'growth' | 'enterprise'): Promise<ImportJobDocument>;
    getImportStatus(jobId: string): Promise<ImportJobDocument>;
    listImports(userId: string, status?: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'): Promise<ImportJobDocument[]>;
    cancelImport(jobId: string): Promise<ImportJobDocument>;
    getProgressPercentage(jobId: string): Promise<number>;
}
//# sourceMappingURL=instagram-import.service.d.ts.map