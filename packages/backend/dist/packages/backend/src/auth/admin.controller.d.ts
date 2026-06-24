import { VerificationService } from './verification.service';
import { Model } from 'mongoose';
import { VerificationRequestDocument, VerificationMethod, VerificationStatus } from '../schemas/verification-request.schema';
export declare class AdminController {
    private readonly verificationService;
    private verificationRequestModel;
    constructor(verificationService: VerificationService, verificationRequestModel: Model<VerificationRequestDocument>);
    getPendingVerifications(status?: string, method?: string, limit?: string, skip?: string): Promise<{
        requests: any;
        total: any;
        limit: number;
        skip: number;
    }>;
    private mapStatus;
    getVerificationStats(): Promise<{
        pending: number;
        approved: number;
        rejected: number;
        total: number;
    }>;
    getVerificationRequest(requestId: string): Promise<{
        id: any;
        userId: import("mongoose").Types.ObjectId;
        instagramUsername: string;
        method: VerificationMethod;
        status: VerificationStatus;
        verificationCode: string;
        verificationUrl: string;
        screenshotUrl: string;
        attempts: import("../schemas/verification-request.schema").VerificationAttempt[];
        verifiedAt: Date;
        expiresAt: Date;
        failureReason: string;
        createdAt: Date;
        updatedAt: Date;
        hoursSinceSubmission: number;
    }>;
    reviewVerification(requestId: string, body: {
        approved: boolean;
        notes: string;
    }): Promise<{
        success: boolean;
        message: string;
        approved: boolean;
    }>;
}
//# sourceMappingURL=admin.controller.d.ts.map