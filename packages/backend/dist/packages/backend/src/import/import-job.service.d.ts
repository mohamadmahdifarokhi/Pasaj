import { Model } from 'mongoose';
import { ImportJob, ImportJobDocument, ImportedItem, ImportError } from '../schemas/import-job.schema';
export declare class ImportJobService {
    private readonly importJobModel;
    constructor(importJobModel: Model<ImportJobDocument>);
    createImportJob(userId: string, source: 'instagram' | 'youtube' | 'tiktok', sourceUsername: string, options: {
        contentTypes: string[];
        dateRange?: {
            start: Date;
            end: Date;
        };
        maxItems?: number;
        includeCarousels?: boolean;
    }, server?: 'iran' | 'foreign'): Promise<ImportJobDocument>;
    getImportJob(jobId: string): Promise<ImportJobDocument>;
    listImportJobs(userId: string, status?: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'): Promise<ImportJobDocument[]>;
    updateStatus(jobId: string, status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'): Promise<ImportJobDocument>;
    updateProgress(jobId: string, progress: {
        total?: number;
        completed?: number;
        failed?: number;
        currentItem?: string;
    }): Promise<ImportJobDocument>;
    addItem(jobId: string, item: Omit<ImportedItem, 'status'> & {
        status?: ImportedItem['status'];
    }): Promise<ImportJobDocument>;
    updateItemStatus(jobId: string, sourceId: string, status: ImportedItem['status'], contentId?: string, error?: string): Promise<ImportJobDocument>;
    addError(jobId: string, error: Omit<ImportError, 'timestamp'>): Promise<ImportJobDocument>;
    cancelImportJob(jobId: string): Promise<ImportJobDocument>;
    getProgressPercentage(job: ImportJob): number;
}
//# sourceMappingURL=import-job.service.d.ts.map