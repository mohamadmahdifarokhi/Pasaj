"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiV1Module = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const api_v1_content_controller_1 = require("./api-v1-content.controller");
const api_v1_products_controller_1 = require("./api-v1-products.controller");
const api_v1_analytics_controller_1 = require("./api-v1-analytics.controller");
const api_key_auth_guard_1 = require("../api-keys/api-key-auth.guard");
const api_key_rate_limit_service_1 = require("../api-keys/api-key-rate-limit.service");
const api_keys_module_1 = require("../api-keys/api-keys.module");
const content_module_1 = require("../content/content.module");
const products_module_1 = require("../products/products.module");
const analytics_module_1 = require("../analytics/analytics.module");
const subscription_module_1 = require("../subscription/subscription.module");
const redis_module_1 = require("../redis/redis.module");
let ApiV1Module = class ApiV1Module {
};
exports.ApiV1Module = ApiV1Module;
exports.ApiV1Module = ApiV1Module = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            api_keys_module_1.ApiKeysModule,
            content_module_1.ContentModule,
            products_module_1.ProductsModule,
            analytics_module_1.AnalyticsModule,
            subscription_module_1.SubscriptionModule,
            redis_module_1.RedisModule,
        ],
        controllers: [
            api_v1_content_controller_1.ApiV1ContentController,
            api_v1_products_controller_1.ApiV1ProductsController,
            api_v1_analytics_controller_1.ApiV1AnalyticsController,
        ],
        providers: [api_key_auth_guard_1.ApiKeyAuthGuard, api_key_rate_limit_service_1.ApiKeyRateLimitService],
    })
], ApiV1Module);
//# sourceMappingURL=api-v1.module.js.map