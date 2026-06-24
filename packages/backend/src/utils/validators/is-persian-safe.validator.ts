/**
 * Custom class-validator decorator for Persian text safety.
 * Rejects strings containing null bytes or ASCII control characters
 * that could indicate injection attempts.
 * Requirements: 18.6, Security
 */

import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import { sanitizationService } from '../sanitization.service';

@ValidatorConstraint({ name: 'isPersianSafe', async: false })
export class IsPersianSafeConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, _args: ValidationArguments): boolean {
    if (value === null || value === undefined) return true; // Let @IsOptional handle nulls
    if (typeof value !== 'string') return true; // Let @IsString handle type errors
    return sanitizationService.isPersianTextSafe(value);
  }

  defaultMessage(_args: ValidationArguments): string {
    return 'متن حاوی کاراکترهای غیرمجاز است'; // "Text contains invalid characters"
  }
}

/**
 * Validates that a string does not contain null bytes or ASCII control
 * characters that could indicate injection attempts.
 * Safe for Persian/Arabic Unicode text.
 */
export function IsPersianSafe(validationOptions?: ValidationOptions): PropertyDecorator {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsPersianSafeConstraint,
    });
  };
}
