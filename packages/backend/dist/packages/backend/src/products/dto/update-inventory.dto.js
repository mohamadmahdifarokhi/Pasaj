"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateInventoryDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
class UpdateInventoryDto {
    tracked;
    quantity;
    lowStockThreshold;
    allowBackorder;
}
exports.UpdateInventoryDto = UpdateInventoryDto;
tslib_1.__decorate([
    (0, class_validator_1.IsBoolean)(),
    tslib_1.__metadata("design:type", Boolean)
], UpdateInventoryDto.prototype, "tracked", void 0);
tslib_1.__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.tracked === true),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], UpdateInventoryDto.prototype, "quantity", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], UpdateInventoryDto.prototype, "lowStockThreshold", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsBoolean)(),
    tslib_1.__metadata("design:type", Boolean)
], UpdateInventoryDto.prototype, "allowBackorder", void 0);
//# sourceMappingURL=update-inventory.dto.js.map