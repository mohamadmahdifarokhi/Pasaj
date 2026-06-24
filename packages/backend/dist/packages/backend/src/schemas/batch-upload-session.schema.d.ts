import { Document, Types } from 'mongoose';
export type BatchUploadSessionDocument = BatchUploadSession & Document;
export declare class BatchUploadSession {
    userId: Types.ObjectId;
    totalFiles: number;
    uploadSessions: Types.ObjectId[];
    status: 'pending' | 'uploading' | 'completed' | 'partial' | 'failed' | 'cancelled';
    progress: {
        total: number;
        completed: number;
        failed: number;
        uploading: number;
        pending: number;
    };
    failedFiles: string[];
    expiresAt: Date;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const BatchUploadSessionSchema: import("mongoose").Schema<BatchUploadSession, import("mongoose").Model<BatchUploadSession, any, any, any, Document<unknown, any, BatchUploadSession, any, {}> & BatchUploadSession & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, BatchUploadSession, Document<unknown, {}, import("mongoose").FlatRecord<BatchUploadSession>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<BatchUploadSession> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=batch-upload-session.schema.d.ts.map