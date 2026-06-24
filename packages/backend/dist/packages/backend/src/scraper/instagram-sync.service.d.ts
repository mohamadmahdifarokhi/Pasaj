import { Model } from 'mongoose';
import { ContentDocument } from '../schemas/content.schema';
import { UserDocument } from '../schemas/user.schema';
import { ApifyInstagramService } from './apify-instagram.service';
import { HikerApiService } from './hikerapi.service';
import { WalletService } from '../wallet/wallet.service';
export interface SyncResult {
    imported: number;
    updated: number;
    skipped: number;
    errors: number;
    total: number;
    requestsUsed: number;
    totalCostIRR: number;
}
export declare class InstagramSyncService {
    private readonly contentModel;
    private readonly userModel;
    private readonly apify;
    private readonly hikerApi;
    private readonly walletService;
    private readonly logger;
    private readonly costPerRequest;
    constructor(contentModel: Model<ContentDocument>, userModel: Model<UserDocument>, apify: ApifyInstagramService, hikerApi: HikerApiService, walletService: WalletService);
    syncUserPosts(userId: string, instagramUsername: string, maxPosts?: number): Promise<SyncResult>;
    private syncWithHikerApi;
    private syncWithApify;
    private extractHashtags;
    estimateSyncCost(maxPosts: number, existingPostCount?: number): {
        estimatedRequests: number;
        estimatedCostIRR: number;
        breakdown: {
            label: string;
            requests: number;
        }[];
    };
    get isApifyConfigured(): boolean;
    get isHikerApiConfigured(): boolean;
    get isConfigured(): boolean;
}
//# sourceMappingURL=instagram-sync.service.d.ts.map