import { Document, Types } from 'mongoose';
export type ImportJobDocument = ImportJob & Document;
export declare class ImportedItem {
    sourceId: string;
    sourceUrl: string;
    contentId?: Types.ObjectId;
    status: 'pending' | 'downloading' | 'processing' | 'completed' | 'failed';
    error?: string;
}
export declare const ImportedItemSchema: import("mongoose").Schema<ImportedItem, import("mongoose").Model<ImportedItem, any, any, any, Document<unknown, any, ImportedItem, any, {}> & ImportedItem & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, ImportedItem, Document<unknown, {}, import("mongoose").FlatRecord<ImportedItem>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<ImportedItem> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class ImportError {
    item: string;
    error: string;
    timestamp: Date;
}
export declare const ImportErrorSchema: import("mongoose").Schema<ImportError, import("mongoose").Model<ImportError, any, any, any, Document<unknown, any, ImportError, any, {}> & ImportError & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, ImportError, Document<unknown, {}, import("mongoose").FlatRecord<ImportError>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<ImportError> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class ImportJob {
    userId: Types.ObjectId;
    source: 'instagram' | 'youtube' | 'tiktok';
    sourceUsername: string;
    options: {
        contentTypes: string[];
        dateRange?: {
            start: Date;
            end: Date;
        };
        maxItems?: number;
        includeCarousels: boolean;
    };
    status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
    progress: {
        total: number;
        completed: number;
        failed: number;
        currentItem?: string;
    };
    items: ImportedItem[];
    errors: ImportError[];
    server: 'iran' | 'foreign';
    startedAt?: Date;
    completedAt?: Date;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const ImportJobSchema: import("mongoose").Schema<ImportJob, import("mongoose").Model<ImportJob, any, any, any, Document<unknown, any, ImportJob, any, {}> & ImportJob & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, ImportJob, Document<unknown, {}, import("mongoose").FlatRecord<ImportJob>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<ImportJob> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=import-job.schema.d.ts.map