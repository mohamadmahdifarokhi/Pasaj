"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateSocialLinksDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class UpdateSocialLinksDto {
    instagram;
    telegram;
    whatsapp;
    website;
}
exports.UpdateSocialLinksDto = UpdateSocialLinksDto;
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateSocialLinksDto.prototype, "instagram", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateSocialLinksDto.prototype, "telegram", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateSocialLinksDto.prototype, "whatsapp", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateSocialLinksDto.prototype, "website", void 0);
//# sourceMappingURL=update-social-links.dto.js.map