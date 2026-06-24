import { IsString, IsEnum, IsOptional, IsIn } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

export class UpdateThemeDto {
  @IsOptional()
  @IsString()
  @SanitizePlainText()
  primaryColor?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  secondaryColor?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  backgroundColor?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  textColor?: string;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  fontFamily?: string;

  @IsOptional()
  @IsEnum(['grid', 'masonry', 'list'])
  layout?: 'grid' | 'masonry' | 'list';

  @IsOptional()
  @IsIn([2, 3, 4])
  gridColumns?: 2 | 3 | 4;
}
