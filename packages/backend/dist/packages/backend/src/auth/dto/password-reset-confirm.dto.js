"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PasswordResetConfirmDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class PasswordResetConfirmDto {
    token;
    newPassword;
}
exports.PasswordResetConfirmDto = PasswordResetConfirmDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)({ message: 'توکن باید رشته باشد' }),
    (0, class_validator_1.IsNotEmpty)({ message: 'توکن الزامی است' }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], PasswordResetConfirmDto.prototype, "token", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)({ message: 'رمز عبور باید رشته باشد' }),
    (0, class_validator_1.IsNotEmpty)({ message: 'رمز عبور الزامی است' }),
    (0, class_validator_1.MinLength)(8, { message: 'رمز عبور باید حداقل ۸ کاراکتر باشد' }),
    (0, class_validator_1.Matches)(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
        message: 'رمز عبور باید شامل حروف بزرگ، کوچک و عدد باشد',
    }),
    tslib_1.__metadata("design:type", String)
], PasswordResetConfirmDto.prototype, "newPassword", void 0);
//# sourceMappingURL=password-reset-confirm.dto.js.map