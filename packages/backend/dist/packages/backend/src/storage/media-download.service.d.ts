import { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { ContentDocument } from '../schemas/content.schema';
export declare class MediaDownloadService {
    private readonly contentModel;
    private readonly config;
    private readonly logger;
    private readonly uploadDir;
    constructor(contentModel: Model<ContentDocument>, config: ConfigService);
    downloadAllForUser(userId: string): Promise<{
        processed: number;
        downloaded: number;
        failed: number;
        skipped: number;
    }>;
    private downloadFile;
    private extractRealUrl;
    private getExtension;
    getStorageStats(userId: string): Promise<{
        totalFiles: number;
        totalSizeBytes: number;
        totalSizeMB: number;
    }>;
}
//# sourceMappingURL=media-download.service.d.ts.map