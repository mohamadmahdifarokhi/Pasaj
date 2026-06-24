"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReorderProductsDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class ReorderProductsDto {
    productIds;
}
exports.ReorderProductsDto = ReorderProductsDto;
tslib_1.__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayNotEmpty)(),
    (0, class_validator_1.IsString)({ each: true }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", Array)
], ReorderProductsDto.prototype, "productIds", void 0);
//# sourceMappingURL=reorder-products.dto.js.map