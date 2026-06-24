import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

export class CreateApiKeyDto {
  @IsString()
  @IsNotEmpty({ message: 'نام کلید API الزامی است' })
  @MaxLength(100, { message: 'نام کلید API نمی‌تواند بیشتر از ۱۰۰ کاراکتر باشد' })
  @SanitizePlainText()
  name: string;
}
