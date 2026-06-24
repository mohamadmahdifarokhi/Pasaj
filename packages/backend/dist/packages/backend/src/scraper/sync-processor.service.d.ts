import { OnModuleInit } from '@nestjs/common';
import { Model } from 'mongoose';
import { ContentDocument } from '../schemas/content.schema';
import { UserDocument } from '../schemas/user.schema';
import { SyncJobDocument } from './sync-job.schema';
import { ApifyInstagramService } from './apify-instagram.service';
import { HikerApiService } from './hikerapi.service';
import { WalletService } from '../wallet/wallet.service';
import { RabbitMQService } from '../queue/rabbitmq.service';
import { MediaDownloadService } from '../storage/media-download.service';
export declare class SyncProcessorService implements OnModuleInit {
    private readonly contentModel;
    private readonly userModel;
    private readonly syncJobModel;
    private readonly apify;
    private readonly hikerApi;
    private readonly walletService;
    private readonly rabbitMQ;
    private readonly mediaDownload;
    private readonly logger;
    private readonly costPerRequest;
    constructor(contentModel: Model<ContentDocument>, userModel: Model<UserDocument>, syncJobModel: Model<SyncJobDocument>, apify: ApifyInstagramService, hikerApi: HikerApiService, walletService: WalletService, rabbitMQ: RabbitMQService, mediaDownload: MediaDownloadService);
    onModuleInit(): Promise<void>;
    processJob(jobId: string): Promise<void>;
    private downloadMediaInBackground;
    private processWithHikerApi;
    private processWithApify;
    private updateJobProgress;
    private addProgressEntry;
    private extractHashtags;
}
//# sourceMappingURL=sync-processor.service.d.ts.map