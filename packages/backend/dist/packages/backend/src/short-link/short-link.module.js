"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShortLinkModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const short_link_controller_1 = require("./short-link.controller");
const short_link_service_1 = require("./short-link.service");
const short_link_schema_1 = require("../schemas/short-link.schema");
let ShortLinkModule = class ShortLinkModule {
};
exports.ShortLinkModule = ShortLinkModule;
exports.ShortLinkModule = ShortLinkModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([{ name: short_link_schema_1.ShortLink.name, schema: short_link_schema_1.ShortLinkSchema }]),
        ],
        controllers: [short_link_controller_1.ShortLinkController],
        providers: [short_link_service_1.ShortLinkService],
        exports: [short_link_service_1.ShortLinkService],
    })
], ShortLinkModule);
//# sourceMappingURL=short-link.module.js.map