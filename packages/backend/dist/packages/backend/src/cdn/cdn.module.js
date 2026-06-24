"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CDNModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const cdn_service_1 = require("./cdn.service");
const cdn_config_1 = tslib_1.__importDefault(require("../config/cdn.config"));
let CDNModule = class CDNModule {
};
exports.CDNModule = CDNModule;
exports.CDNModule = CDNModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forFeature(cdn_config_1.default),
        ],
        providers: [cdn_service_1.CDNService],
        exports: [cdn_service_1.CDNService],
    })
], CDNModule);
//# sourceMappingURL=cdn.module.js.map