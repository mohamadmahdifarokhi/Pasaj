import { Document } from 'mongoose';
export type BackupDocument = Backup & Document;
export declare enum BackupType {
    FULL = "full",
    INCREMENTAL = "incremental"
}
export declare enum BackupStatus {
    PENDING = "pending",
    IN_PROGRESS = "in_progress",
    COMPLETED = "completed",
    FAILED = "failed",
    VERIFIED = "verified"
}
export declare class Backup {
    type: BackupType;
    status: BackupStatus;
    startedAt: Date;
    completedAt?: Date;
    sizeBytes: number;
    location: string;
    checksum?: string;
    errorMessage?: string;
    durationMs?: number;
    databaseName: string;
    verified: boolean;
    expiresAt: Date;
    remoteLocation?: string;
    remoteKey?: string;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const BackupSchema: import("mongoose").Schema<Backup, import("mongoose").Model<Backup, any, any, any, Document<unknown, any, Backup, any, {}> & Backup & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Backup, Document<unknown, {}, import("mongoose").FlatRecord<Backup>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Backup> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=backup.schema.d.ts.map