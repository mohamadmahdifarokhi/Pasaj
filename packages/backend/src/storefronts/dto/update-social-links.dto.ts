import { IsString, IsOptional } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

export class UpdateSocialLinksDto {
  @IsOptional()
  @IsString()
  @SanitizePlainText()
  instagram?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  telegram?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  whatsapp?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  bale?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  website?: string;
}
