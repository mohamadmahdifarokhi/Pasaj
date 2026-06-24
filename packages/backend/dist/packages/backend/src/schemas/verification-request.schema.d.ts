import { Document, Types } from 'mongoose';
export type VerificationRequestDocument = VerificationRequest & Document;
export declare enum VerificationMethod {
    OAUTH = "oauth",
    VERIFICATION_CODE = "verification_code",
    BIO_LINK = "bio_link",
    SCREENSHOT = "screenshot",
    MANUAL_REVIEW = "manual_review"
}
export declare enum VerificationStatus {
    PENDING = "pending",
    IN_PROGRESS = "in_progress",
    COMPLETED = "completed",
    FAILED = "failed"
}
export interface VerificationAttempt {
    timestamp: Date;
    method: VerificationMethod;
    status: 'success' | 'failed';
    notes?: string;
}
export declare class VerificationRequest {
    userId: Types.ObjectId;
    instagramUsername: string;
    platform: string;
    method: VerificationMethod;
    status: VerificationStatus;
    verificationCode?: string;
    verificationUrl?: string;
    screenshotUrl?: string;
    attempts: VerificationAttempt[];
    verifiedAt?: Date;
    expiresAt?: Date;
    failureReason?: string;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const VerificationRequestSchema: import("mongoose").Schema<VerificationRequest, import("mongoose").Model<VerificationRequest, any, any, any, Document<unknown, any, VerificationRequest, any, {}> & VerificationRequest & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, VerificationRequest, Document<unknown, {}, import("mongoose").FlatRecord<VerificationRequest>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<VerificationRequest> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=verification-request.schema.d.ts.map