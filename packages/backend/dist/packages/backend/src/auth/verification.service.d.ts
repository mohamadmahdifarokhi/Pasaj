import { Model } from 'mongoose';
import { VerificationRequestDocument, VerificationMethod } from '../schemas/verification-request.schema';
import { UserDocument } from '../schemas/user.schema';
import { InstagramScraperService } from './instagram-scraper.service';
import { CDNService } from '../cdn/cdn.service';
import { EmailService as CoreEmailService } from '../email/email.service';
export declare class VerificationService {
    private verificationRequestModel;
    private userModel;
    private instagramScraperService;
    private cdnService;
    private coreEmailService;
    private readonly logger;
    private readonly CODE_LENGTH;
    private readonly CODE_EXPIRY_HOURS;
    private readonly REVIEW_SLA_HOURS;
    constructor(verificationRequestModel: Model<VerificationRequestDocument>, userModel: Model<UserDocument>, instagramScraperService: InstagramScraperService, cdnService: CDNService, coreEmailService: CoreEmailService);
    generateVerificationCode(): Promise<string>;
    generateVerificationUrl(): Promise<string>;
    initiateVerification(userId: string, instagramUsername: string, method: VerificationMethod): Promise<VerificationRequestDocument>;
    getVerificationRequest(requestId: string): Promise<VerificationRequestDocument>;
    getActiveVerificationRequest(userId: string): Promise<VerificationRequestDocument | null>;
    addVerificationAttempt(requestId: string, method: VerificationMethod, status: 'success' | 'failed', notes?: string): Promise<void>;
    completeVerification(requestId: string): Promise<void>;
    failVerification(requestId: string, reason: string): Promise<void>;
    verifyViaOAuth(userId: string, instagramUsername: string, requestId?: string): Promise<VerificationRequestDocument>;
    getOrCreateOAuthRequest(userId: string, instagramUsername: string): Promise<VerificationRequestDocument>;
    checkStoryVerification(requestId: string): Promise<boolean>;
    checkPostVerification(requestId: string): Promise<boolean>;
    checkBioVerification(requestId: string): Promise<boolean>;
    checkVerificationCode(requestId: string, method: 'story' | 'post' | 'bio'): Promise<boolean>;
    uploadVerificationScreenshot(requestId: string, screenshot: Buffer, fileName: string, mimeType: string): Promise<VerificationRequestDocument>;
    manualReview(requestId: string, approved: boolean, reviewNotes: string): Promise<void>;
}
//# sourceMappingURL=verification.service.d.ts.map