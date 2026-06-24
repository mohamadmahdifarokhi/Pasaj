import { IsString, IsNotEmpty, IsObject, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { SanitizePlainText, SanitizeUrl } from '../../utils/sanitize.decorator';

/**
 * Push Subscription Keys DTO
 * Contains the encryption keys for push notifications
 */
export class PushSubscriptionKeysDto {
  @IsString()
  @IsNotEmpty()
  @SanitizePlainText()
  p256dh: string;

  @IsString()
  @IsNotEmpty()
  @SanitizePlainText()
  auth: string;
}

/**
 * Push Subscription DTO
 * Represents a Web Push API subscription
 *
 * Task 9.5: Push notification subscription
 * Requirement 10.9: Support push notifications for important updates
 */
export class PushSubscriptionDto {
  @IsString()
  @IsNotEmpty()
  @SanitizeUrl()
  endpoint: string;

  @IsObject()
  @ValidateNested()
  @Type(() => PushSubscriptionKeysDto)
  keys: PushSubscriptionKeysDto;
}

/**
 * Send Push Notification DTO
 * Used to send a push notification to a user
 */
export class SendPushNotificationDto {
  @IsString()
  @IsNotEmpty()
  @SanitizePlainText()
  title: string;

  @IsString()
  @IsNotEmpty()
  @SanitizePlainText()
  body: string;

  @IsString()
  @SanitizeUrl()
  icon?: string;

  @IsString()
  @SanitizeUrl()
  badge?: string;

  @IsObject()
  data?: Record<string, any>;

  @IsObject()
  actions?: Array<{
    action: string;
    title: string;
    icon?: string;
  }>;
}
