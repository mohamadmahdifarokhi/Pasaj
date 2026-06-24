import { ValidationOptions, ValidatorConstraintInterface, ValidationArguments } from 'class-validator';
export declare class IsPersianSafeConstraint implements ValidatorConstraintInterface {
    validate(value: unknown, _args: ValidationArguments): boolean;
    defaultMessage(_args: ValidationArguments): string;
}
export declare function IsPersianSafe(validationOptions?: ValidationOptions): PropertyDecorator;
//# sourceMappingURL=is-persian-safe.validator.d.ts.map