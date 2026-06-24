import { IsString, IsNumber, IsEnum, IsOptional, IsArray, Min, Max, Matches } from 'class-validator';
import { SanitizePlainText, SanitizeRichText } from '../../utils/sanitize.decorator';
import { IsPersianSafe } from '../../utils/validators/is-persian-safe.validator';

export class InitiateUploadDto {
  @IsString()
  @SanitizePlainText()
  fileName: string;

  @IsNumber()
  @Min(1)
  fileSize: number;

  @IsString()
  @Matches(/^(video\/(mp4|quicktime|x-msvideo|webm)|image\/(jpeg|png|webp))$/, {
    message: 'Invalid MIME type. Supported formats: MP4, MOV, AVI, WebM (video); JPEG, PNG, WebP (image)',
  })
  mimeType: string;

  @IsEnum(['video', 'image'])
  contentType: 'video' | 'image';

  @IsOptional()
  @IsString()
  @IsPersianSafe()
  @SanitizePlainText()
  title?: string;

  @IsOptional()
  @IsString()
  @IsPersianSafe()
  @SanitizeRichText()
  description?: string;

  @IsOptional()
  @IsString()
  @IsPersianSafe()
  @SanitizeRichText()
  caption?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @SanitizePlainText()
  tags?: string[];

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  category?: string;

  @IsOptional()
  @IsNumber()
  @Min(1048576) // Minimum 1MB
  @Max(10485760) // Maximum 10MB
  chunkSize?: number;
}
