"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateVariantDto = exports.CreateVariantDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class CreateVariantDto {
    name;
    options;
    price;
    sku;
    inventory;
    image;
}
exports.CreateVariantDto = CreateVariantDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], CreateVariantDto.prototype, "name", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsObject)(),
    tslib_1.__metadata("design:type", Object)
], CreateVariantDto.prototype, "options", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], CreateVariantDto.prototype, "price", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], CreateVariantDto.prototype, "sku", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], CreateVariantDto.prototype, "inventory", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], CreateVariantDto.prototype, "image", void 0);
class UpdateVariantDto {
    name;
    options;
    price;
    sku;
    inventory;
    image;
}
exports.UpdateVariantDto = UpdateVariantDto;
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateVariantDto.prototype, "name", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    tslib_1.__metadata("design:type", Object)
], UpdateVariantDto.prototype, "options", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], UpdateVariantDto.prototype, "price", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateVariantDto.prototype, "sku", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], UpdateVariantDto.prototype, "inventory", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UpdateVariantDto.prototype, "image", void 0);
//# sourceMappingURL=variant.dto.js.map