import {
  IsString,
  IsNumber,
  IsEnum,
  IsOptional,
  IsArray,
  IsBoolean,
  Min,
  MinLength,
  MaxLength,
  ValidateNested,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SanitizePlainText, SanitizeRichText } from '../../utils/sanitize.decorator';
import { IsPersianSafe } from '../../utils/validators/is-persian-safe.validator';

class ProductVariantDto {
  @IsString()
  id: string;

  @IsString()
  name: string;

  @IsObject()
  options: Record<string, string>;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsString()
  sku?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  inventory?: number;

  @IsOptional()
  @IsString()
  image?: string;
}

class InventoryDto {
  @IsBoolean()
  tracked: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  quantity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  lowStockThreshold?: number;

  @IsBoolean()
  allowBackorder: boolean;
}

class DimensionsDto {
  @IsNumber()
  @Min(0)
  length: number;

  @IsNumber()
  @Min(0)
  width: number;

  @IsNumber()
  @Min(0)
  height: number;

  @IsEnum(['cm', 'in'])
  unit: 'cm' | 'in';
}

class ExternalLinkDto {
  @IsEnum(['website', 'instagram', 'telegram', 'whatsapp'])
  type: 'website' | 'instagram' | 'telegram' | 'whatsapp';

  @IsString()
  url: string;
}

class PurchaseLinkDto {
  @IsString()
  @MinLength(1)
  label: string;

  @IsString()
  @MinLength(1)
  url: string;

  @IsOptional()
  @IsEnum(['digikala', 'torob', 'basalam', 'website', 'other'])
  platform?: 'digikala' | 'torob' | 'basalam' | 'website' | 'other';
}

class SeoDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywords?: string[];
}

export class CreateProductDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  @IsPersianSafe()
  @SanitizePlainText()
  name: string;

  @IsString()
  @IsPersianSafe()
  @SanitizeRichText()
  description: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsOptional()
  @IsEnum(['IRR', 'USD'])
  currency?: 'IRR' | 'USD';

  @IsOptional()
  @IsNumber()
  @Min(0)
  compareAtPrice?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductVariantDto)
  variants?: ProductVariantDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => InventoryDto)
  inventory?: InventoryDto;

  @IsString()
  @IsPersianSafe()
  @SanitizePlainText()
  category: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @SanitizePlainText()
  tags?: string[];

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  sku?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  barcode?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  weight?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => DimensionsDto)
  dimensions?: DimensionsDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExternalLinkDto)
  externalLinks?: ExternalLinkDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseLinkDto)
  purchaseLinks?: PurchaseLinkDto[];

  @IsOptional()
  @IsEnum(['active', 'draft', 'archived'])
  status?: 'active' | 'draft' | 'archived';

  @IsOptional()
  @ValidateNested()
  @Type(() => SeoDto)
  seo?: SeoDto;
}
