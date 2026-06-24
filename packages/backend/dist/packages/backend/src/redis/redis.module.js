"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RedisModule = exports.QUEUE_NAMES = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const redis_service_1 = require("./redis.service");
const redis_config_1 = tslib_1.__importDefault(require("../config/redis.config"));
exports.QUEUE_NAMES = {
    UPLOAD_PROCESSING: 'upload-processing',
    VIDEO_COMPRESSION: 'video-compression',
    CONTENT_REPLICATION: 'content-replication',
};
let RedisModule = class RedisModule {
};
exports.RedisModule = RedisModule;
exports.RedisModule = RedisModule = tslib_1.__decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forFeature(redis_config_1.default),
        ],
        providers: [redis_service_1.RedisService],
        exports: [redis_service_1.RedisService],
    })
], RedisModule);
//# sourceMappingURL=redis.module.js.map