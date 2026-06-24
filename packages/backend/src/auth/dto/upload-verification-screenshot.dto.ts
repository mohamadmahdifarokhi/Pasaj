import { IsString, IsNotEmpty } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

export class UploadVerificationScreenshotDto {
  @IsString()
  @IsNotEmpty({ message: 'شناسه درخواست تأیید الزامی است' })
  @SanitizePlainText()
  requestId: string;
}
