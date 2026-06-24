"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const bull_1 = require("@nestjs/bull");
const import_job_schema_1 = require("../schemas/import-job.schema");
const user_schema_1 = require("../schemas/user.schema");
const content_schema_1 = require("../schemas/content.schema");
const import_job_service_1 = require("./import-job.service");
const instagram_import_service_1 = require("./instagram-import.service");
const instagram_import_processor_1 = require("./instagram-import.processor");
const import_billing_service_1 = require("./import-billing.service");
const import_controller_1 = require("./import.controller");
const email_module_1 = require("../email/email.module");
const scraper_module_1 = require("../scraper/scraper.module");
const wallet_module_1 = require("../wallet/wallet.module");
const queue_module_1 = require("../queue/queue.module");
const sync_job_schema_1 = require("../scraper/sync-job.schema");
let ImportModule = class ImportModule {
};
exports.ImportModule = ImportModule;
exports.ImportModule = ImportModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: import_job_schema_1.ImportJob.name, schema: import_job_schema_1.ImportJobSchema },
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
                { name: content_schema_1.Content.name, schema: content_schema_1.ContentSchema },
                { name: sync_job_schema_1.SyncJob.name, schema: sync_job_schema_1.SyncJobSchema },
            ]),
            bull_1.BullModule.registerQueue({
                name: 'instagram-import',
            }),
            email_module_1.EmailModule,
            (0, common_1.forwardRef)(() => scraper_module_1.ScraperModule),
            wallet_module_1.WalletModule,
            queue_module_1.QueueModule,
        ],
        controllers: [import_controller_1.ImportController],
        providers: [
            import_job_service_1.ImportJobService,
            instagram_import_service_1.InstagramImportService,
            import_billing_service_1.ImportBillingService,
            instagram_import_processor_1.InstagramImportProcessor,
        ],
        exports: [
            import_job_service_1.ImportJobService,
            instagram_import_service_1.InstagramImportService,
            import_billing_service_1.ImportBillingService,
        ],
    })
], ImportModule);
//# sourceMappingURL=import.module.js.map