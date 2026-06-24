"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WatermarkModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const watermark_service_1 = require("./watermark.service");
const user_schema_1 = require("../schemas/user.schema");
let WatermarkModule = class WatermarkModule {
};
exports.WatermarkModule = WatermarkModule;
exports.WatermarkModule = WatermarkModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
            ]),
        ],
        providers: [watermark_service_1.WatermarkService],
        exports: [watermark_service_1.WatermarkService],
    })
], WatermarkModule);
//# sourceMappingURL=watermark.module.js.map