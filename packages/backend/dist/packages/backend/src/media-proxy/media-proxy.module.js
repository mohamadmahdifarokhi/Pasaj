"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MediaProxyModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const media_proxy_controller_1 = require("./media-proxy.controller");
let MediaProxyModule = class MediaProxyModule {
};
exports.MediaProxyModule = MediaProxyModule;
exports.MediaProxyModule = MediaProxyModule = tslib_1.__decorate([
    (0, common_1.Module)({
        controllers: [media_proxy_controller_1.MediaProxyController],
    })
], MediaProxyModule);
//# sourceMappingURL=media-proxy.module.js.map