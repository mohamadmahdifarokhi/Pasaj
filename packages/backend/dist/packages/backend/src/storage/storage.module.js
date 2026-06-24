"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorageModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const storage_service_1 = require("./storage.service");
const storage_controller_1 = require("./storage.controller");
const storage_abstraction_service_1 = require("./storage-abstraction.service");
const media_download_service_1 = require("./media-download.service");
const github_sync_scheduler_1 = require("./github-sync.scheduler");
const content_schema_1 = require("../schemas/content.schema");
const redis_module_1 = require("../redis/redis.module");
const safe_require_1 = require("../utils/safe-require");
let StorageModule = class StorageModule {
};
exports.StorageModule = StorageModule;
exports.StorageModule = StorageModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([{ name: content_schema_1.Content.name, schema: content_schema_1.ContentSchema }]),
            redis_module_1.RedisModule,
            safe_require_1.ScheduleModule.forRoot(),
        ],
        controllers: [storage_controller_1.StorageController],
        providers: [storage_service_1.StorageService, storage_abstraction_service_1.StorageAbstractionService, media_download_service_1.MediaDownloadService, github_sync_scheduler_1.GitHubSyncScheduler],
        exports: [storage_service_1.StorageService, storage_abstraction_service_1.StorageAbstractionService, media_download_service_1.MediaDownloadService],
    })
], StorageModule);
//# sourceMappingURL=storage.module.js.map