import { ConfigService } from '@nestjs/config';
import { StorageAbstractionService } from './storage-abstraction.service';
export declare class GitHubSyncScheduler {
    private readonly configService;
    private readonly storageAbstraction;
    private readonly logger;
    constructor(configService: ConfigService, storageAbstraction: StorageAbstractionService);
    syncFromGitHub(): Promise<void>;
    triggerSync(): Promise<{
        status: string;
        path: 1 | 2 | 3;
    }>;
}
//# sourceMappingURL=github-sync.scheduler.d.ts.map