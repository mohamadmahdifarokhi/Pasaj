"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SearchModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const bull_1 = require("@nestjs/bull");
const typesense_service_1 = require("./typesense.service");
const content_indexing_service_1 = require("./content-indexing.service");
const content_indexing_processor_1 = require("./content-indexing.processor");
const search_controller_1 = require("./search.controller");
const search_analytics_service_1 = require("./search-analytics.service");
const typesense_config_1 = tslib_1.__importDefault(require("../config/typesense.config"));
let SearchModule = class SearchModule {
};
exports.SearchModule = SearchModule;
exports.SearchModule = SearchModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forFeature(typesense_config_1.default),
            bull_1.BullModule.registerQueue({
                name: 'content-indexing',
            }),
        ],
        controllers: [search_controller_1.SearchController],
        providers: [typesense_service_1.TypesenseService, content_indexing_service_1.ContentIndexingService, content_indexing_processor_1.ContentIndexingProcessor, search_analytics_service_1.SearchAnalyticsService],
        exports: [typesense_service_1.TypesenseService, content_indexing_service_1.ContentIndexingService, search_analytics_service_1.SearchAnalyticsService],
    })
], SearchModule);
//# sourceMappingURL=search.module.js.map