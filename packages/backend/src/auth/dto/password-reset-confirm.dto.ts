import { IsNotEmpty, IsString, MinLength, Matches } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

export class PasswordResetConfirmDto {
  @IsString({ message: 'توکن باید رشته باشد' })
  @IsNotEmpty({ message: 'توکن الزامی است' })
  @SanitizePlainText()
  token: string;

  @IsString({ message: 'رمز عبور باید رشته باشد' })
  @IsNotEmpty({ message: 'رمز عبور الزامی است' })
  @MinLength(8, { message: 'رمز عبور باید حداقل ۸ کاراکتر باشد' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'رمز عبور باید شامل حروف بزرگ، کوچک و عدد باشد',
  })
  newPassword: string;
}
