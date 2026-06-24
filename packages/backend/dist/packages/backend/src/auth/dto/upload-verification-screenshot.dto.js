"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UploadVerificationScreenshotDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class UploadVerificationScreenshotDto {
    requestId;
}
exports.UploadVerificationScreenshotDto = UploadVerificationScreenshotDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'شناسه درخواست تأیید الزامی است' }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UploadVerificationScreenshotDto.prototype, "requestId", void 0);
//# sourceMappingURL=upload-verification-screenshot.dto.js.map