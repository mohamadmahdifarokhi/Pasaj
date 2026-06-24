"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SetLowStockThresholdDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
class SetLowStockThresholdDto {
    threshold;
}
exports.SetLowStockThresholdDto = SetLowStockThresholdDto;
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0, { message: 'آستانه موجودی کم نمی‌تواند منفی باشد' }),
    tslib_1.__metadata("design:type", Number)
], SetLowStockThresholdDto.prototype, "threshold", void 0);
//# sourceMappingURL=set-low-stock-threshold.dto.js.map