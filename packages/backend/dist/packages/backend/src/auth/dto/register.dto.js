"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RegisterDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
const is_persian_safe_validator_1 = require("../../utils/validators/is-persian-safe.validator");
class RegisterDto {
    email;
    password;
    phone;
    instagramHandle;
}
exports.RegisterDto = RegisterDto;
tslib_1.__decorate([
    (0, class_validator_1.IsEmail)({}, { message: 'ایمیل معتبر وارد کنید' }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], RegisterDto.prototype, "email", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)({ message: 'رمز عبور باید رشته باشد' }),
    (0, class_validator_1.MinLength)(8, { message: 'رمز عبور باید حداقل ۸ کاراکتر باشد' }),
    (0, class_validator_1.Matches)(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
        message: 'رمز عبور باید شامل حروف بزرگ، کوچک و اعداد باشد',
    }),
    tslib_1.__metadata("design:type", String)
], RegisterDto.prototype, "password", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)({ message: 'شماره تلفن باید رشته باشد' }),
    (0, class_validator_1.Matches)(/^(\+98|0)?9\d{9}$/, {
        message: 'شماره تلفن معتبر وارد کنید',
    }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], RegisterDto.prototype, "phone", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)({ message: 'نام کاربری اینستاگرام باید رشته باشد' }),
    (0, is_persian_safe_validator_1.IsPersianSafe)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], RegisterDto.prototype, "instagramHandle", void 0);
//# sourceMappingURL=register.dto.js.map