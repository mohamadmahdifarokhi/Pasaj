import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { ContentDocument } from '../schemas/content.schema';
import { ApifyInstagramService } from './apify-instagram.service';
export declare class InstagramRefreshScheduler {
    private readonly contentModel;
    private readonly apify;
    private readonly config;
    private readonly logger;
    constructor(contentModel: Model<ContentDocument>, apify: ApifyInstagramService, config: ConfigService);
    refreshInstagramUrls(): Promise<void>;
}
//# sourceMappingURL=instagram-refresh.scheduler.d.ts.map