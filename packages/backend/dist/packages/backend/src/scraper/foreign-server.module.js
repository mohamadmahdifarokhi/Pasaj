"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ForeignServerModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const scraper_service_1 = require("./scraper.service");
const scraper_controller_1 = require("./scraper.controller");
const bunnynet_service_1 = require("./bunnynet.service");
const server_communication_service_1 = require("./server-communication.service");
const instagram_import_scraper_service_1 = require("./instagram-import-scraper.service");
const foreign_server_scheduler_1 = require("./foreign-server.scheduler");
const foreign_server_health_controller_1 = require("./foreign-server-health.controller");
const scraper_config_1 = tslib_1.__importDefault(require("../config/scraper.config"));
const safe_require_1 = require("../utils/safe-require");
let ForeignServerModule = class ForeignServerModule {
};
exports.ForeignServerModule = ForeignServerModule;
exports.ForeignServerModule = ForeignServerModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({
                isGlobal: true,
                envFilePath: ['.env.foreign', '.env'],
                load: [scraper_config_1.default],
            }),
            safe_require_1.ScheduleModule.forRoot(),
        ],
        controllers: [scraper_controller_1.ScraperController, foreign_server_health_controller_1.ForeignServerHealthController],
        providers: [
            scraper_service_1.ScraperService,
            bunnynet_service_1.BunnyNetService,
            server_communication_service_1.ServerCommunicationService,
            instagram_import_scraper_service_1.InstagramImportScraperService,
            foreign_server_scheduler_1.ForeignServerScheduler,
        ],
    })
], ForeignServerModule);
//# sourceMappingURL=foreign-server.module.js.map