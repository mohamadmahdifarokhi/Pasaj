"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProcessReturnDto = exports.ProcessSaleDto = exports.EnableTrackingDto = exports.SetStockDto = exports.AdjustStockDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class AdjustStockDto {
    delta;
    reason;
    note;
}
exports.AdjustStockDto = AdjustStockDto;
tslib_1.__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.NotEquals)(0, { message: 'تغییر موجودی نمی‌تواند صفر باشد' }),
    tslib_1.__metadata("design:type", Number)
], AdjustStockDto.prototype, "delta", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(['manual_adjustment', 'sale', 'return', 'restock', 'correction', 'initial']),
    tslib_1.__metadata("design:type", String)
], AdjustStockDto.prototype, "reason", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], AdjustStockDto.prototype, "note", void 0);
class SetStockDto {
    quantity;
    reason;
    note;
}
exports.SetStockDto = SetStockDto;
tslib_1.__decorate([
    (0, class_validator_1.IsNumber)(),
    tslib_1.__metadata("design:type", Number)
], SetStockDto.prototype, "quantity", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(['manual_adjustment', 'sale', 'return', 'restock', 'correction', 'initial']),
    tslib_1.__metadata("design:type", String)
], SetStockDto.prototype, "reason", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], SetStockDto.prototype, "note", void 0);
class EnableTrackingDto {
    initialQuantity;
    lowStockThreshold;
}
exports.EnableTrackingDto = EnableTrackingDto;
tslib_1.__decorate([
    (0, class_validator_1.IsNumber)(),
    tslib_1.__metadata("design:type", Number)
], EnableTrackingDto.prototype, "initialQuantity", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    tslib_1.__metadata("design:type", Number)
], EnableTrackingDto.prototype, "lowStockThreshold", void 0);
class ProcessSaleDto {
    quantity;
    note;
}
exports.ProcessSaleDto = ProcessSaleDto;
tslib_1.__decorate([
    (0, class_validator_1.IsInt)({ message: 'تعداد فروش باید عدد صحیح باشد' }),
    (0, class_validator_1.Min)(1, { message: 'تعداد فروش باید بیشتر از صفر باشد' }),
    tslib_1.__metadata("design:type", Number)
], ProcessSaleDto.prototype, "quantity", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], ProcessSaleDto.prototype, "note", void 0);
class ProcessReturnDto {
    quantity;
    note;
}
exports.ProcessReturnDto = ProcessReturnDto;
tslib_1.__decorate([
    (0, class_validator_1.IsInt)({ message: 'تعداد مرجوعی باید عدد صحیح باشد' }),
    (0, class_validator_1.Min)(1, { message: 'تعداد مرجوعی باید بیشتر از صفر باشد' }),
    tslib_1.__metadata("design:type", Number)
], ProcessReturnDto.prototype, "quantity", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], ProcessReturnDto.prototype, "note", void 0);
//# sourceMappingURL=adjust-stock.dto.js.map