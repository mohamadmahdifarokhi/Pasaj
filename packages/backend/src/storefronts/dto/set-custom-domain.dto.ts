import { IsString, IsNotEmpty, Matches } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

/**
 * DTO for setting a custom domain on a storefront
 * Requirements: 17.1, 17.9
 */
export class SetCustomDomainDto {
  /**
   * The custom domain to configure (e.g., "shop.example.com" or "example.com")
   * Supports both apex domains and subdomains.
   * Requirements: 17.7
   */
  @IsString()
  @IsNotEmpty({ message: 'دامنه سفارشی نمی‌تواند خالی باشد' })
  @Matches(
    /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/,
    { message: 'فرمت دامنه نامعتبر است' },
  )
  @SanitizePlainText()
  domain: string;
}
