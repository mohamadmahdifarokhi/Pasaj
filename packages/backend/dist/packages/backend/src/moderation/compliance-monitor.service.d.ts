import { Model } from 'mongoose';
import { ModerationDocument } from '../schemas/moderation.schema';
export interface ComplianceMetrics {
    totalFlagged: number;
    pendingReview: number;
    autoHidden: number;
    removed: number;
    approved: number;
    appealed: number;
    reviewedWithin24h: number;
    avgReviewTimeHours: number;
    sla24hComplianceRate: number;
    generatedAt: Date;
}
export declare class ComplianceMonitorService {
    private readonly moderationModel;
    private readonly logger;
    static readonly REVIEW_SLA_HOURS = 24;
    constructor(moderationModel: Model<ModerationDocument>);
    checkSlaCompliance(): Promise<void>;
    getMetrics(): Promise<ComplianceMetrics>;
    getOverdueItems(): Promise<string[]>;
    getComplianceSummary(): Promise<{
        isCompliant: boolean;
        overdueCount: number;
        pendingCount: number;
        slaRate: number;
        message: string;
    }>;
}
//# sourceMappingURL=compliance-monitor.service.d.ts.map