import { Document, Types } from 'mongoose';
export type ModerationDocument = ModerationRecord & Document;
export declare enum ModerationStatus {
    PENDING = "pending",
    APPROVED = "approved",
    REMOVED = "removed",
    APPEALED = "appealed"
}
export declare enum ModerationAction {
    FLAG = "flag",
    REMOVE = "remove",
    APPROVE = "approve",
    APPEAL = "appeal",
    APPEAL_APPROVED = "appeal_approved",
    APPEAL_REJECTED = "appeal_rejected"
}
export declare class ModerationRecord {
    contentId: Types.ObjectId;
    contentOwnerId: Types.ObjectId;
    status: ModerationStatus;
    flagCount: number;
    isHidden: boolean;
    auditLog: Array<{
        action: ModerationAction;
        performedBy?: Types.ObjectId;
        performedByRole: 'admin' | 'visitor' | 'system';
        reason?: string;
        notes?: string;
        timestamp: Date;
    }>;
    removalReason?: string;
    moderatedBy?: Types.ObjectId;
    moderatedAt?: Date;
    appealText?: string;
    appealedAt?: Date;
    ownerNotified: boolean;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const ModerationSchema: import("mongoose").Schema<ModerationRecord, import("mongoose").Model<ModerationRecord, any, any, any, Document<unknown, any, ModerationRecord, any, {}> & ModerationRecord & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, ModerationRecord, Document<unknown, {}, import("mongoose").FlatRecord<ModerationRecord>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<ModerationRecord> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=moderation.schema.d.ts.map