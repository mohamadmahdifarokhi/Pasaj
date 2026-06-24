"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiKeysModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const api_keys_controller_1 = require("./api-keys.controller");
const api_keys_service_1 = require("./api-keys.service");
const api_key_rate_limit_service_1 = require("./api-key-rate-limit.service");
const api_key_schema_1 = require("../schemas/api-key.schema");
const auth_module_1 = require("../auth/auth.module");
const subscription_module_1 = require("../subscription/subscription.module");
const redis_module_1 = require("../redis/redis.module");
let ApiKeysModule = class ApiKeysModule {
};
exports.ApiKeysModule = ApiKeysModule;
exports.ApiKeysModule = ApiKeysModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([{ name: api_key_schema_1.ApiKey.name, schema: api_key_schema_1.ApiKeySchema }]),
            auth_module_1.AuthModule,
            subscription_module_1.SubscriptionModule,
            redis_module_1.RedisModule,
        ],
        controllers: [api_keys_controller_1.ApiKeysController],
        providers: [api_keys_service_1.ApiKeysService, api_key_rate_limit_service_1.ApiKeyRateLimitService],
        exports: [api_keys_service_1.ApiKeysService, api_key_rate_limit_service_1.ApiKeyRateLimitService],
    })
], ApiKeysModule);
//# sourceMappingURL=api-keys.module.js.map