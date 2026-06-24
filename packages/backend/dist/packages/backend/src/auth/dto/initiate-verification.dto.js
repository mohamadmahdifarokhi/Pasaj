"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InitiateVerificationDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
const verification_request_schema_1 = require("../../schemas/verification-request.schema");
class InitiateVerificationDto {
    instagramUsername;
    method;
}
exports.InitiateVerificationDto = InitiateVerificationDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'نام کاربری اینستاگرام الزامی است' }),
    (0, class_validator_1.MinLength)(1, { message: 'نام کاربری اینستاگرام باید حداقل ۱ کاراکتر باشد' }),
    (0, class_validator_1.MaxLength)(30, { message: 'نام کاربری اینستاگرام نباید بیشتر از ۳۰ کاراکتر باشد' }),
    (0, class_validator_1.Matches)(/^[a-zA-Z0-9._]+$/, {
        message: 'نام کاربری اینستاگرام فقط می‌تواند شامل حروف، اعداد، نقطه و زیرخط باشد',
    }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], InitiateVerificationDto.prototype, "instagramUsername", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsEnum)(verification_request_schema_1.VerificationMethod, {
        message: 'روش تأیید نامعتبر است',
    }),
    tslib_1.__metadata("design:type", String)
], InitiateVerificationDto.prototype, "method", void 0);
//# sourceMappingURL=initiate-verification.dto.js.map