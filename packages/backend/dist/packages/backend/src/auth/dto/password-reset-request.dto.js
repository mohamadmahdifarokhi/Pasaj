"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PasswordResetRequestDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class PasswordResetRequestDto {
    email;
}
exports.PasswordResetRequestDto = PasswordResetRequestDto;
tslib_1.__decorate([
    (0, class_validator_1.IsEmail)({}, { message: 'ایمیل معتبر نیست' }),
    (0, class_validator_1.IsNotEmpty)({ message: 'ایمیل الزامی است' }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], PasswordResetRequestDto.prototype, "email", void 0);
//# sourceMappingURL=password-reset-request.dto.js.map