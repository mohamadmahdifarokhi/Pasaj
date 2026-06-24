import { Model } from 'mongoose';
import { UserDocument } from '../schemas/user.schema';
import { EmailService } from '../email/email.service';
export interface NotificationPayload {
    userId: string;
    type: 'video_processing_complete' | 'video_processing_failed' | 'import_complete' | 'storage_warning' | 'low_stock_alert';
    title: string;
    message: string;
    data?: Record<string, any>;
}
export declare class NotificationService {
    private readonly userModel;
    private readonly emailService;
    private readonly logger;
    constructor(userModel: Model<UserDocument>, emailService: EmailService);
    sendNotification(payload: NotificationPayload): Promise<void>;
    notifyVideoProcessingComplete(userId: string, contentId: string, contentTitle: string, processingTime: number): Promise<void>;
    notifyVideoProcessingFailed(userId: string, contentId: string, contentTitle: string, error: string): Promise<void>;
    notifyImportComplete(userId: string, importJobId: string, itemsImported: number, itemsFailed: number): Promise<void>;
    notifyStorageWarning(userId: string, usagePercent: number, usedGB: number, totalGB: number): Promise<void>;
}
//# sourceMappingURL=notification.service.d.ts.map