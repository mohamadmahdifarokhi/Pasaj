import { Document, Types } from 'mongoose';
export type UploadSessionDocument = UploadSession & Document;
export declare class UploadSession {
    userId: Types.ObjectId;
    fileName: string;
    fileSize: number;
    mimeType: string;
    contentType: 'video' | 'image';
    totalChunks: number;
    chunkSize: number;
    uploadedChunks: number[];
    status: 'pending' | 'uploading' | 'completed' | 'failed' | 'cancelled';
    errorMessage?: string;
    metadata?: {
        title?: string;
        description?: string;
        caption?: string;
        tags?: string[];
        category?: string;
    };
    contentId?: Types.ObjectId;
    expiresAt: Date;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const UploadSessionSchema: import("mongoose").Schema<UploadSession, import("mongoose").Model<UploadSession, any, any, any, Document<unknown, any, UploadSession, any, {}> & UploadSession & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, UploadSession, Document<unknown, {}, import("mongoose").FlatRecord<UploadSession>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<UploadSession> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=upload-session.schema.d.ts.map