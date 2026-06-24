import {
  IsString,
  IsNumber,
  IsOptional,
  IsObject,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

/**
 * DTO for creating a product variant
 * Requirements: 5.1 (Product variants with options, pricing, and inventory)
 */
export class CreateVariantDto {
  @IsString()
  @SanitizePlainText()
  name: string;

  @IsObject()
  options: Record<string, string>; // e.g., { size: 'L', color: 'Red' }

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number; // Override product price

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  sku?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  inventory?: number;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  image?: string;
}

/**
 * DTO for updating a product variant
 * Requirements: 5.1 (Product variants with options, pricing, and inventory)
 */
export class UpdateVariantDto {
  @IsOptional()
  @IsString()
  @SanitizePlainText()
  name?: string;

  @IsOptional()
  @IsObject()
  options?: Record<string, string>;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  sku?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  inventory?: number;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  image?: string;
}
