import { ModerationService } from './moderation.service';
import { ContentFilterService } from './content-filter.service';
import { ComplianceMonitorService } from './compliance-monitor.service';
import { ModerationStatus } from '../schemas/moderation.schema';
import { UserDocument } from '../schemas/user.schema';
export declare class ModerationController {
    private readonly moderationService;
    private readonly contentFilterService;
    private readonly complianceMonitorService;
    constructor(moderationService: ModerationService, contentFilterService: ContentFilterService, complianceMonitorService: ComplianceMonitorService);
    flagContent(contentId: string, body: {
        reason: string;
    }): Promise<{
        success: boolean;
        message: string;
        flagCount: number;
        isHidden: boolean;
    }>;
    submitAppeal(contentId: string, body: {
        appealText: string;
    }, req: {
        user: UserDocument;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
    listFlaggedContent(status?: ModerationStatus, page?: number, limit?: number): Promise<import("./moderation.service").PaginatedModerationResponse>;
    getModerationStats(): Promise<{
        pending: number;
        appealed: number;
        removedLast24h: number;
        approvedLast24h: number;
        autoHidden: number;
    }>;
    getModerationRecord(recordId: string): Promise<import("../schemas/moderation.schema").ModerationDocument>;
    moderateContent(recordId: string, body: {
        action: 'approve' | 'remove';
        reason?: string;
        notes?: string;
    }, req: {
        user: UserDocument;
    }): Promise<{
        success: boolean;
        message: string;
        status: ModerationStatus;
    }>;
    resolveAppeal(recordId: string, body: {
        approved: boolean;
        notes?: string;
    }, req: {
        user: UserDocument;
    }): Promise<{
        success: boolean;
        message: string;
        status: ModerationStatus;
    }>;
    scanContent(contentId: string): Promise<import("./content-filter.service").FilterResult>;
    checkText(body: {
        text: string;
    }): Promise<{
        flagged: boolean;
        matchedKeywords: string[];
    }>;
    getKeywords(): Promise<{
        keywords: string[];
    }>;
    addKeyword(body: {
        keyword: string;
    }): Promise<{
        message: string;
        keywords: string[];
    }>;
    removeKeyword(keyword: string): Promise<{
        message: string;
        keywords: string[];
    }>;
    getComplianceMetrics(): Promise<import("./compliance-monitor.service").ComplianceMetrics>;
    getComplianceSummary(): Promise<{
        isCompliant: boolean;
        overdueCount: number;
        pendingCount: number;
        slaRate: number;
        message: string;
    }>;
    getOverdueItems(): Promise<{
        overdue: string[];
        count: number;
    }>;
}
//# sourceMappingURL=moderation.controller.d.ts.map