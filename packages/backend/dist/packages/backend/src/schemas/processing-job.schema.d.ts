import { Document, Types } from 'mongoose';
export type ProcessingJobDocument = ProcessingJob & Document;
export declare class ProcessingJob {
    userId: Types.ObjectId;
    contentId: Types.ObjectId;
    jobId: string;
    jobType: 'video-compression' | 'thumbnail-generation' | 'metadata-extraction' | 'bulk-import';
    status: 'queued' | 'processing' | 'completed' | 'failed' | 'retrying';
    jobData?: Record<string, any>;
    result?: Record<string, any>;
    error?: string;
    errorHistory: string[];
    attempts: number;
    maxAttempts: number;
    startedAt?: Date;
    completedAt?: Date;
    failedAt?: Date;
    nextRetryAt?: Date;
    processingMetrics?: {
        queueTime?: number;
        processingTime?: number;
        totalTime?: number;
        originalSize?: number;
        compressedSize?: number;
        compressionRatio?: number;
    };
}
export declare const ProcessingJobSchema: import("mongoose").Schema<ProcessingJob, import("mongoose").Model<ProcessingJob, any, any, any, Document<unknown, any, ProcessingJob, any, {}> & ProcessingJob & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, ProcessingJob, Document<unknown, {}, import("mongoose").FlatRecord<ProcessingJob>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<ProcessingJob> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=processing-job.schema.d.ts.map