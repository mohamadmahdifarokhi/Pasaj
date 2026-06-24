"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UploadSecurityInterceptor = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const operators_1 = require("rxjs/operators");
const file_upload_security_service_1 = require("./file-upload-security.service");
let UploadSecurityInterceptor = class UploadSecurityInterceptor {
    fileUploadSecurityService;
    constructor(fileUploadSecurityService) {
        this.fileUploadSecurityService = fileUploadSecurityService;
    }
    intercept(context, next) {
        return next.handle().pipe((0, operators_1.tap)(() => {
            const response = context.switchToHttp().getResponse();
            const securityHeaders = this.fileUploadSecurityService.getUploadSecurityHeaders();
            Object.entries(securityHeaders).forEach(([header, value]) => {
                response.setHeader(header, value);
            });
        }));
    }
};
exports.UploadSecurityInterceptor = UploadSecurityInterceptor;
exports.UploadSecurityInterceptor = UploadSecurityInterceptor = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [file_upload_security_service_1.FileUploadSecurityService])
], UploadSecurityInterceptor);
//# sourceMappingURL=upload-security.interceptor.js.map