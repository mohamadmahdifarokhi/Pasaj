"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateThemeDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class UpdateThemeDto {
    primaryColor;
    secondaryColor;
    backgroundColor;
    textColor;
    fontFamily;
    layout;
    gridColumns;
}
exports.UpdateThemeDto = UpdateThemeDto;
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateThemeDto.prototype, "primaryColor", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateThemeDto.prototype, "secondaryColor", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateThemeDto.prototype, "backgroundColor", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateThemeDto.prototype, "textColor", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateThemeDto.prototype, "fontFamily", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(['grid', 'masonry', 'list']),
    tslib_1.__metadata("design:type", String)
], UpdateThemeDto.prototype, "layout", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)([2, 3, 4]),
    tslib_1.__metadata("design:type", Number)
], UpdateThemeDto.prototype, "gridColumns", void 0);
//# sourceMappingURL=update-theme.dto.js.map