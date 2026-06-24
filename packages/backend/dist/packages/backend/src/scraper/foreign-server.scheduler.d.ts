import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperService } from './scraper.service';
import { ServerCommunicationService } from './server-communication.service';
export declare class ForeignServerScheduler implements OnModuleInit {
    private readonly scraperService;
    private readonly serverCommunicationService;
    private readonly configService;
    private readonly logger;
    private isProcessing;
    constructor(scraperService: ScraperService, serverCommunicationService: ServerCommunicationService, configService: ConfigService);
    onModuleInit(): Promise<void>;
    pollReplicationJobs(): Promise<void>;
    checkIranServerHealth(): Promise<void>;
}
//# sourceMappingURL=foreign-server.scheduler.d.ts.map