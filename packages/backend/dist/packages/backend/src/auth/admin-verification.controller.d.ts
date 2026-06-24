import { VerificationService } from './verification.service';
import { Model } from 'mongoose';
import { VerificationRequestDocument } from '../schemas/verification-request.schema';
import { UserDocument } from '../schemas/user.schema';
export declare class AdminVerificationController {
    private readonly verificationService;
    private readonly verificationModel;
    private readonly userModel;
    constructor(verificationService: VerificationService, verificationModel: Model<VerificationRequestDocument>, userModel: Model<UserDocument>);
    listRequests(status?: string, page?: number, limit?: number): Promise<{
        requests: {
            _id: any;
            userId: any;
            instagramUsername: any;
            code: any;
            method: any;
            platform: any;
            status: "pending" | "approved" | "rejected";
            createdAt: any;
            userEmail: any;
            userUsername: any;
            notes: any;
            attempts: any;
        }[];
        total: number;
        page: number;
        limit: number;
    }>;
    reviewRequest(id: string, body: {
        approved: boolean;
        notes?: string;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
    getStats(): Promise<{
        pending: number;
        approved: number;
        rejected: number;
        total: number;
    }>;
    private mapStatus;
}
//# sourceMappingURL=admin-verification.controller.d.ts.map