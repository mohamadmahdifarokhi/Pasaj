"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SetCustomDomainDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class SetCustomDomainDto {
    domain;
}
exports.SetCustomDomainDto = SetCustomDomainDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'دامنه سفارشی نمی‌تواند خالی باشد' }),
    (0, class_validator_1.Matches)(/^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/, { message: 'فرمت دامنه نامعتبر است' }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], SetCustomDomainDto.prototype, "domain", void 0);
//# sourceMappingURL=set-custom-domain.dto.js.map