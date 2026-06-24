import { IsString, IsBoolean, IsOptional, IsUrl, Matches } from 'class-validator';
import { SanitizePlainText, SanitizeUrl } from '../../utils/sanitize.decorator';

/**
 * DTO for updating storefront branding configuration.
 * Requirements: 25.1, 25.2, 25.3, 25.4, 25.8
 *
 * - logo: Custom logo URL replacing platform logo (Req 25.2)
 * - brandPrimaryColor / brandSecondaryColor: Custom brand colors (Req 25.3)
 * - favicon: Custom favicon URL (Req 25.8)
 * - customFont: Custom font family name
 * - showPoweredBy: Hide "Powered by Pasaj" footer (Req 25.4, Enterprise only)
 * - coverImage: Cover image URL for storefront header
 */
export class UpdateBrandingDto {
  @IsOptional()
  @IsString()
  @SanitizeUrl()
  logo?: string;

  @IsOptional()
  @IsString()
  @SanitizeUrl()
  coverImage?: string;

  @IsOptional()
  @IsString()
  @SanitizeUrl()
  favicon?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  customFont?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, {
    message: 'brandPrimaryColor must be a valid hex color (e.g. #FF5733)',
  })
  @SanitizePlainText()
  brandPrimaryColor?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, {
    message: 'brandSecondaryColor must be a valid hex color (e.g. #10B981)',
  })
  @SanitizePlainText()
  brandSecondaryColor?: string;

  @IsOptional()
  @IsBoolean()
  showPoweredBy?: boolean;
}
