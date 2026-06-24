import { Model } from 'mongoose';
import { Job } from 'bull';
import { ImportJobService } from './import-job.service';
import { ImportBillingService } from './import-billing.service';
import { EmailService } from '../email/email.service';
import { ServerCommunicationService } from '../scraper/server-communication.service';
import { WalletService } from '../wallet/wallet.service';
import { RabbitMQService } from '../queue/rabbitmq.service';
type UserDoc = {
    email?: string;
    _id: unknown;
};
type ContentDoc = {
    _id: unknown;
};
interface ScrapeInstagramPayload {
    jobId: string;
    userId: string;
    instagramUsername: string;
    options: {
        contentTypes: ('posts' | 'reels' | 'stories')[];
        dateRange?: {
            start: string;
            end: string;
        };
        maxItems?: number;
        includeCarousels: boolean;
    };
}
export declare class InstagramImportProcessor {
    private readonly importJobService;
    private readonly importBillingService;
    private readonly emailService;
    private readonly serverCommunicationService;
    private readonly walletService;
    private readonly rabbitMQService;
    private readonly userModel;
    private readonly contentModel;
    private readonly logger;
    constructor(importJobService: ImportJobService, importBillingService: ImportBillingService, emailService: EmailService, serverCommunicationService: ServerCommunicationService, walletService: WalletService, rabbitMQService: RabbitMQService, userModel: Model<UserDoc>, contentModel: Model<ContentDoc>);
    handleScrapeInstagram(job: Job<ScrapeInstagramPayload>): Promise<void>;
    private runImportWithProgressTracking;
    private pollImportJobUntilComplete;
    private sendCompletionEmail;
    private sendFailureEmail;
    private sleep;
}
export {};
//# sourceMappingURL=instagram-import.processor.d.ts.map