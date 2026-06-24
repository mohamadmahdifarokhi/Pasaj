import { StorageService } from './storage.service';
import { StorageAbstractionService } from './storage-abstraction.service';
import { MediaDownloadService } from './media-download.service';
export declare class StorageController {
    private readonly storageService;
    private readonly storageAbstraction;
    private readonly mediaDownload;
    private readonly logger;
    constructor(storageService: StorageService, storageAbstraction: StorageAbstractionService, mediaDownload: MediaDownloadService);
    getStorageUsage(req: any): Promise<{
        formatted: {
            used: string;
            quota: string;
            remaining: string;
        };
        usedBytes: number;
        quotaBytes: number;
        usedGB: number;
        quotaGB: number;
        percentageUsed: number;
        isUnlimited: boolean;
        remainingBytes: number;
        remainingGB: number;
    }>;
    getQuotaWarning(req: any): Promise<{
        message: string;
        isNearQuota: boolean;
        percentageUsed: number;
        threshold: number;
    }>;
    getSystemStatus(): Promise<{
        activePath: 1 | 2 | 3;
        arvanAvailable: boolean;
        githubAvailable: boolean;
        description: string;
    }>;
    downloadMedia(req: any): Promise<{
        processed: number;
        downloaded: number;
        failed: number;
        skipped: number;
        success: boolean;
        message: string;
    }>;
    getLocalStats(req: any): Promise<{
        totalFiles: number;
        totalSizeBytes: number;
        totalSizeMB: number;
    }>;
}
//# sourceMappingURL=storage.controller.d.ts.map