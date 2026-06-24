import { Document, Types } from 'mongoose';
export type ReplicationRecordDocument = ReplicationRecord & Document;
export declare class ReplicationRecord {
    contentId: Types.ObjectId;
    userId: Types.ObjectId;
    direction: 'iran_to_foreign' | 'foreign_to_iran';
    status: 'pending' | 'queued' | 'in_progress' | 'completed' | 'failed' | 'retrying';
    priority: 'critical' | 'high' | 'normal' | 'low';
    sourceFileUrl: string;
    fileName: string;
    contentType: string;
    checksumSha256: string;
    fileSize: number;
    destinationUrl?: string;
    isNewContent: boolean;
    contentCreatedAt?: Date;
    attempts: number;
    maxAttempts: number;
    lastAttemptAt?: Date;
    completedAt?: Date;
    error?: string;
    errorHistory: string[];
    nextRetryAt?: Date;
    processingTimeMs?: number;
    checksumVerified: boolean;
    bullJobId?: string;
    metadata?: {
        title?: string;
        type?: 'video' | 'image';
        originalSource?: 'upload' | 'instagram' | 'scrape';
    };
}
export declare const ReplicationRecordSchema: import("mongoose").Schema<ReplicationRecord, import("mongoose").Model<ReplicationRecord, any, any, any, Document<unknown, any, ReplicationRecord, any, {}> & ReplicationRecord & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, ReplicationRecord, Document<unknown, {}, import("mongoose").FlatRecord<ReplicationRecord>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<ReplicationRecord> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=replication-record.schema.d.ts.map