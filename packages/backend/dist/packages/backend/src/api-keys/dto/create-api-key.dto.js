"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CreateApiKeyDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class CreateApiKeyDto {
    name;
}
exports.CreateApiKeyDto = CreateApiKeyDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'نام کلید API الزامی است' }),
    (0, class_validator_1.MaxLength)(100, { message: 'نام کلید API نمی‌تواند بیشتر از ۱۰۰ کاراکتر باشد' }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], CreateApiKeyDto.prototype, "name", void 0);
//# sourceMappingURL=create-api-key.dto.js.map