import { ConfigService } from '@nestjs/config';
import { BunnyNetService } from './bunnynet.service';
import { ServerCommunicationService } from './server-communication.service';
import { InstagramImportScraperService } from './instagram-import-scraper.service';
import { ImportJob, ReplicationJob, ReplicationResult, ContentSyncPayload } from './scraper.types';
export declare class ScraperService {
    private readonly bunnyNetService;
    private readonly serverCommunicationService;
    private readonly configService;
    private readonly instagramImportScraper;
    private readonly logger;
    private readonly maxRequestsPerHour;
    private readonly requestCounts;
    constructor(bunnyNetService: BunnyNetService, serverCommunicationService: ServerCommunicationService, configService: ConfigService, instagramImportScraper: InstagramImportScraperService);
    processReplicationJob(job: ReplicationJob): Promise<ReplicationResult>;
    scrapeAndProcessInstagramAccount(job: ImportJob): Promise<void>;
    processImportJob(job: ImportJob): Promise<void>;
    private processImportItem;
    replicateContentFromIran(payload: ContentSyncPayload): Promise<boolean>;
    pollAndProcessJobs(): Promise<void>;
    calculateChecksum(buffer: Buffer): string;
    private checkRateLimit;
    private extractFileName;
    private getExtensionFromUrl;
    private detectContentType;
    private sleep;
}
//# sourceMappingURL=scraper.service.d.ts.map