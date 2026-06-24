import { Document, Types } from 'mongoose';
export type SyncJobDocument = SyncJob & Document;
export declare class SyncJob {
    userId: Types.ObjectId;
    instagramUsername: string;
    status: 'queued' | 'running' | 'completed' | 'failed';
    maxPosts: number;
    totalPosts: number;
    processedPosts: number;
    importedPosts: number;
    updatedPosts: number;
    skippedPosts: number;
    errorPosts: number;
    requestsUsed: number;
    totalCostIRR: number;
    progressLog: Array<{
        postId: string;
        title: string;
        action: 'imported' | 'updated' | 'skipped' | 'error';
        cost: number;
        requests: number;
        timestamp: Date;
    }>;
    errorMessage?: string;
    provider: string;
    startedAt?: Date;
    completedAt?: Date;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const SyncJobSchema: import("mongoose").Schema<SyncJob, import("mongoose").Model<SyncJob, any, any, any, Document<unknown, any, SyncJob, any, {}> & SyncJob & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, SyncJob, Document<unknown, {}, import("mongoose").FlatRecord<SyncJob>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<SyncJob> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=sync-job.schema.d.ts.map