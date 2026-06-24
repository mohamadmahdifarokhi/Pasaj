import { ConfigService } from '@nestjs/config';
export interface PostData {
    id: string;
    source: 'arvan' | 'github' | 'manual';
    mediaUrl: string;
    thumbnailUrl?: string;
    caption?: string;
    instagramId?: string;
    fileSizeBytes?: number;
    createdAt: Date;
}
export declare class StorageAbstractionService {
    private readonly configService;
    private readonly logger;
    constructor(configService: ConfigService);
    getPosts(userId: string, limit?: number): Promise<PostData[]>;
    isArvanAvailable(): Promise<boolean>;
    private fetchFromArvan;
    isGithubAvailable(): Promise<boolean>;
    private fetchFromGithubLocal;
    processGithubPullResults(userId: string): Promise<{
        processed: number;
        errors: number;
    }>;
    private fetchFromManualUpload;
    getSystemStatus(): Promise<{
        activePath: 1 | 2 | 3;
        arvanAvailable: boolean;
        githubAvailable: boolean;
        description: string;
    }>;
}
//# sourceMappingURL=storage-abstraction.service.d.ts.map