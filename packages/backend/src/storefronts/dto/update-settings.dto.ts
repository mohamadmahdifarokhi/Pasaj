import { IsBoolean, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

class ContactInfoDto {
  @IsOptional()
  @IsString()
  @SanitizePlainText()
  email?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  phone?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  address?: string;
}

export class UpdateSettingsDto {
  @IsOptional()
  @IsBoolean()
  showProductPrices?: boolean;

  @IsOptional()
  @IsBoolean()
  showViewCounts?: boolean;

  @IsOptional()
  @IsBoolean()
  enableSearch?: boolean;

  @IsOptional()
  @IsBoolean()
  enableFilters?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => ContactInfoDto)
  contactInfo?: ContactInfoDto;
}
