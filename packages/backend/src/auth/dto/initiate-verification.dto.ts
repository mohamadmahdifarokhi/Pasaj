import { IsString, IsEnum, IsNotEmpty, MinLength, MaxLength, Matches } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';
import { VerificationMethod } from '../../schemas/verification-request.schema';

export class InitiateVerificationDto {
  @IsString()
  @IsNotEmpty({ message: 'نام کاربری اینستاگرام الزامی است' })
  @MinLength(1, { message: 'نام کاربری اینستاگرام باید حداقل ۱ کاراکتر باشد' })
  @MaxLength(30, { message: 'نام کاربری اینستاگرام نباید بیشتر از ۳۰ کاراکتر باشد' })
  @Matches(/^[a-zA-Z0-9._]+$/, {
    message: 'نام کاربری اینستاگرام فقط می‌تواند شامل حروف، اعداد، نقطه و زیرخط باشد',
  })
  @SanitizePlainText()
  instagramUsername: string;

  @IsEnum(VerificationMethod, {
    message: 'روش تأیید نامعتبر است',
  })
  method: VerificationMethod;
}
