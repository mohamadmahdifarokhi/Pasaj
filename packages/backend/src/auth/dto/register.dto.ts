import { IsEmail, IsString, MinLength, Matches, IsOptional } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';
import { IsPersianSafe } from '../../utils/validators/is-persian-safe.validator';

export class RegisterDto {
  @IsEmail({}, { message: 'ایمیل معتبر وارد کنید' })
  @SanitizePlainText()
  email!: string;

  @IsString({ message: 'رمز عبور باید رشته باشد' })
  @MinLength(8, { message: 'رمز عبور باید حداقل ۸ کاراکتر باشد' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'رمز عبور باید شامل حروف بزرگ، کوچک و اعداد باشد',
  })
  password!: string;

  @IsString({ message: 'شماره تلفن باید رشته باشد' })
  @Matches(/^(\+98|0)?9\d{9}$/, {
    message: 'شماره تلفن معتبر وارد کنید',
  })
  @SanitizePlainText()
  phone!: string;

  @IsOptional()
  @IsString({ message: 'نام کاربری اینستاگرام باید رشته باشد' })
  @IsPersianSafe()
  @SanitizePlainText()
  instagramHandle?: string;
}
