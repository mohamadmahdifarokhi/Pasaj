import { IsEmail, IsNotEmpty } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

export class PasswordResetRequestDto {
  @IsEmail({}, { message: 'ایمیل معتبر نیست' })
  @IsNotEmpty({ message: 'ایمیل الزامی است' })
  @SanitizePlainText()
  email: string;
}
