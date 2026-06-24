"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateBrandingDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class UpdateBrandingDto {
    logo;
    coverImage;
    favicon;
    customFont;
    brandPrimaryColor;
    brandSecondaryColor;
    showPoweredBy;
}
exports.UpdateBrandingDto = UpdateBrandingDto;
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizeUrl)(),
    tslib_1.__metadata("design:type", String)
], UpdateBrandingDto.prototype, "logo", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizeUrl)(),
    tslib_1.__metadata("design:type", String)
], UpdateBrandingDto.prototype, "coverImage", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizeUrl)(),
    tslib_1.__metadata("design:type", String)
], UpdateBrandingDto.prototype, "favicon", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateBrandingDto.prototype, "customFont", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, {
        message: 'brandPrimaryColor must be a valid hex color (e.g. #FF5733)',
    }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateBrandingDto.prototype, "brandPrimaryColor", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, {
        message: 'brandSecondaryColor must be a valid hex color (e.g. #10B981)',
    }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateBrandingDto.prototype, "brandSecondaryColor", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    tslib_1.__metadata("design:type", Boolean)
], UpdateBrandingDto.prototype, "showPoweredBy", void 0);
//# sourceMappingURL=update-branding.dto.js.map