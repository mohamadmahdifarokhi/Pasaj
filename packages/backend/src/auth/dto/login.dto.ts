import { IsEmail, IsString, MinLength } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

export class LoginDto {
  @IsEmail({}, { message: 'ایمیل معتبر وارد کنید' })
  @SanitizePlainText()
  email: string;

  @IsString({ message: 'رمز عبور باید رشته باشد' })
  @MinLength(8, { message: 'رمز عبور باید حداقل ۸ کاراکتر باشد' })
  password: string;
}
