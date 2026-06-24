import {
  IsString,
  IsOptional,
  IsNumber,
  IsArray,
  IsEnum,
  Min,
  Max,
  ValidateNested,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Price range filter for product search
 */
class PriceRangeDto {
  @IsNumber()
  @Min(0)
  min: number;

  @IsNumber()
  @Min(0)
  max: number;
}

/**
 * Date range filter for search
 */
class DateRangeDto {
  @IsString()
  start: string;

  @IsString()
  end: string;
}

/**
 * Filters for search queries
 */
class SearchFiltersDto {
  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsArray()
  @IsEnum(['video', 'image'], { each: true })
  contentType?: ('video' | 'image')[];

  @IsOptional()
  @ValidateNested()
  @Type(() => PriceRangeDto)
  priceRange?: PriceRangeDto;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsArray()
  @IsEnum(['active', 'draft', 'archived'], { each: true })
  status?: ('active' | 'draft' | 'archived')[];

  @IsOptional()
  @ValidateNested()
  @Type(() => DateRangeDto)
  dateRange?: DateRangeDto;
}

/**
 * DTO for the POST /api/search endpoint
 * Supports query, filters, and pagination
 *
 * Requirements: 7.2
 */
export class SearchDto {
  @IsString()
  @MinLength(1)
  query: string;

  @IsOptional()
  @IsEnum(['content', 'products', 'all'])
  type?: 'content' | 'products' | 'all';

  @IsOptional()
  @ValidateNested()
  @Type(() => SearchFiltersDto)
  filters?: SearchFiltersDto;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  perPage?: number;
}
