"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateSEODto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class UpdateSEODto {
    title;
    description;
    keywords;
    ogImage;
}
exports.UpdateSEODto = UpdateSEODto;
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateSEODto.prototype, "title", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizeRichText)(),
    tslib_1.__metadata("design:type", String)
], UpdateSEODto.prototype, "description", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsString)({ each: true }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", Array)
], UpdateSEODto.prototype, "keywords", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateSEODto.prototype, "ogImage", void 0);
//# sourceMappingURL=update-seo.dto.js.map