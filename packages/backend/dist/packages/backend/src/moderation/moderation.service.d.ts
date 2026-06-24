import { Model } from 'mongoose';
import { ModerationDocument, ModerationStatus } from '../schemas/moderation.schema';
import { ContentDocument } from '../schemas/content.schema';
import { UserDocument } from '../schemas/user.schema';
import { EmailService } from '../email/email.service';
export interface FlagContentDto {
    reason: string;
}
export interface ModerateContentDto {
    action: 'approve' | 'remove';
    reason?: string;
    notes?: string;
}
export interface AppealDto {
    appealText: string;
}
export interface ModerationListOptions {
    status?: ModerationStatus;
    page?: number;
    limit?: number;
}
export interface PaginatedModerationResponse {
    items: ModerationDocument[];
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
}
export declare class ModerationService {
    private moderationModel;
    private contentModel;
    private userModel;
    private readonly emailService;
    private readonly logger;
    private readonly AUTO_HIDE_THRESHOLD;
    constructor(moderationModel: Model<ModerationDocument>, contentModel: Model<ContentDocument>, userModel: Model<UserDocument>, emailService: EmailService);
    flagContent(contentId: string, dto: FlagContentDto): Promise<ModerationDocument>;
    listFlaggedContent(options?: ModerationListOptions): Promise<PaginatedModerationResponse>;
    getModerationRecord(recordId: string): Promise<ModerationDocument>;
    getModerationRecordByContentId(contentId: string): Promise<ModerationDocument | null>;
    moderateContent(recordId: string, adminId: string, dto: ModerateContentDto): Promise<ModerationDocument>;
    submitAppeal(contentId: string, ownerId: string, dto: AppealDto): Promise<ModerationDocument>;
    resolveAppeal(recordId: string, adminId: string, approved: boolean, notes?: string): Promise<ModerationDocument>;
    getModerationStats(): Promise<{
        pending: number;
        appealed: number;
        removedLast24h: number;
        approvedLast24h: number;
        autoHidden: number;
    }>;
    private notifyContentOwnerOfRemoval;
}
//# sourceMappingURL=moderation.service.d.ts.map