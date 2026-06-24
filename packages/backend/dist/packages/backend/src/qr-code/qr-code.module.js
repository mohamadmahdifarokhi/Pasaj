"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QrCodeModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const qr_code_controller_1 = require("./qr-code.controller");
const qr_code_service_1 = require("./qr-code.service");
let QrCodeModule = class QrCodeModule {
};
exports.QrCodeModule = QrCodeModule;
exports.QrCodeModule = QrCodeModule = tslib_1.__decorate([
    (0, common_1.Module)({
        controllers: [qr_code_controller_1.QrCodeController],
        providers: [qr_code_service_1.QrCodeService],
        exports: [qr_code_service_1.QrCodeService],
    })
], QrCodeModule);
//# sourceMappingURL=qr-code.module.js.map