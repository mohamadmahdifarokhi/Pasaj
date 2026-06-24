import { Job } from 'bull';
export interface VerificationReviewJob {
    requestId: string;
    userId: string;
    instagramUsername: string;
    screenshotUrl: string;
    submittedAt: Date;
}
export declare class VerificationReviewProcessor {
    private readonly logger;
    handleVerificationReview(job: Job<VerificationReviewJob>): Promise<{
        success: boolean;
        requestId: string;
        queuedAt: Date;
    }>;
    handleCompleted(job: Job<VerificationReviewJob>): Promise<void>;
    handleFailed(job: Job<VerificationReviewJob>): Promise<void>;
}
//# sourceMappingURL=verification-review.processor.d.ts.map