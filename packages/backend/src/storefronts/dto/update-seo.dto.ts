import { IsString, IsArray, IsOptional } from 'class-validator';
import { SanitizePlainText, SanitizeRichText } from '../../utils/sanitize.decorator';

export class UpdateSEODto {
  @IsOptional()
  @IsString()
  @SanitizePlainText()
  title?: string;

  @IsOptional()
  @IsString()
  @SanitizeRichText()
  description?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @SanitizePlainText()
  keywords?: string[];

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  ogImage?: string;
}
