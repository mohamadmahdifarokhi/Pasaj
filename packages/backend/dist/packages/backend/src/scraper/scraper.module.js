"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScraperModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const scraper_service_1 = require("./scraper.service");
const scraper_controller_1 = require("./scraper.controller");
const bunnynet_service_1 = require("./bunnynet.service");
const server_communication_service_1 = require("./server-communication.service");
const instagram_import_scraper_service_1 = require("./instagram-import-scraper.service");
const apify_instagram_service_1 = require("./apify-instagram.service");
const hikerapi_service_1 = require("./hikerapi.service");
const instagram_sync_service_1 = require("./instagram-sync.service");
const sync_processor_service_1 = require("./sync-processor.service");
const instagram_refresh_scheduler_1 = require("./instagram-refresh.scheduler");
const import_module_1 = require("../import/import.module");
const wallet_module_1 = require("../wallet/wallet.module");
const queue_module_1 = require("../queue/queue.module");
const storage_module_1 = require("../storage/storage.module");
const content_schema_1 = require("../schemas/content.schema");
const user_schema_1 = require("../schemas/user.schema");
const sync_job_schema_1 = require("./sync-job.schema");
let ScraperModule = class ScraperModule {
};
exports.ScraperModule = ScraperModule;
exports.ScraperModule = ScraperModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule,
            (0, common_1.forwardRef)(() => import_module_1.ImportModule),
            (0, common_1.forwardRef)(() => wallet_module_1.WalletModule),
            queue_module_1.QueueModule,
            storage_module_1.StorageModule,
            mongoose_1.MongooseModule.forFeature([
                { name: content_schema_1.Content.name, schema: content_schema_1.ContentSchema },
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
                { name: sync_job_schema_1.SyncJob.name, schema: sync_job_schema_1.SyncJobSchema },
            ]),
        ],
        controllers: [scraper_controller_1.ScraperController],
        providers: [
            scraper_service_1.ScraperService,
            bunnynet_service_1.BunnyNetService,
            server_communication_service_1.ServerCommunicationService,
            instagram_import_scraper_service_1.InstagramImportScraperService,
            apify_instagram_service_1.ApifyInstagramService,
            hikerapi_service_1.HikerApiService,
            instagram_sync_service_1.InstagramSyncService,
            sync_processor_service_1.SyncProcessorService,
            instagram_refresh_scheduler_1.InstagramRefreshScheduler,
        ],
        exports: [
            scraper_service_1.ScraperService,
            bunnynet_service_1.BunnyNetService,
            server_communication_service_1.ServerCommunicationService,
            instagram_import_scraper_service_1.InstagramImportScraperService,
            apify_instagram_service_1.ApifyInstagramService,
            hikerapi_service_1.HikerApiService,
            instagram_sync_service_1.InstagramSyncService,
        ],
    })
], ScraperModule);
//# sourceMappingURL=scraper.module.js.map