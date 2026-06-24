"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnlinkProductDto = exports.LinkProductDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class PositionDto {
    x;
    y;
}
tslib_1.__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1),
    tslib_1.__metadata("design:type", Number)
], PositionDto.prototype, "x", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1),
    tslib_1.__metadata("design:type", Number)
], PositionDto.prototype, "y", void 0);
class LinkProductDto {
    contentId;
    timestamp;
    position;
}
exports.LinkProductDto = LinkProductDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], LinkProductDto.prototype, "contentId", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], LinkProductDto.prototype, "timestamp", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => PositionDto),
    tslib_1.__metadata("design:type", PositionDto)
], LinkProductDto.prototype, "position", void 0);
class UnlinkProductDto {
    contentId;
}
exports.UnlinkProductDto = UnlinkProductDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], UnlinkProductDto.prototype, "contentId", void 0);
//# sourceMappingURL=link-product.dto.js.map