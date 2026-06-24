"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IsPersianSafeConstraint = void 0;
exports.IsPersianSafe = IsPersianSafe;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitization_service_1 = require("../sanitization.service");
let IsPersianSafeConstraint = class IsPersianSafeConstraint {
    validate(value, _args) {
        if (value === null || value === undefined)
            return true;
        if (typeof value !== 'string')
            return true;
        return sanitization_service_1.sanitizationService.isPersianTextSafe(value);
    }
    defaultMessage(_args) {
        return 'متن حاوی کاراکترهای غیرمجاز است';
    }
};
exports.IsPersianSafeConstraint = IsPersianSafeConstraint;
exports.IsPersianSafeConstraint = IsPersianSafeConstraint = tslib_1.__decorate([
    (0, class_validator_1.ValidatorConstraint)({ name: 'isPersianSafe', async: false })
], IsPersianSafeConstraint);
function IsPersianSafe(validationOptions) {
    return function (object, propertyName) {
        (0, class_validator_1.registerDecorator)({
            target: object.constructor,
            propertyName,
            options: validationOptions,
            constraints: [],
            validator: IsPersianSafeConstraint,
        });
    };
}
//# sourceMappingURL=is-persian-safe.validator.js.map