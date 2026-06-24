import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ApiKeysService } from './api-keys.service';
import { ApiKeyRateLimitService } from './api-key-rate-limit.service';
import { SubscriptionService } from '../subscription/subscription.service';

export const IS_PUBLIC_API = 'isPublicApi';

/**
 * ApiKeyAuthGuard
 *
 * Validates Bearer API keys for the /api/v1/* routes.
 * - Extracts the key from the Authorization header (Bearer <key>)
 * - Validates against the hashed key in the database
 * - Enforces Enterprise tier requirement (Requirement 20.1)
 * - Enforces rate limiting: 1000 requests/hour per API key (Requirement 20.4)
 *
 * Requirements: 20.2, 20.4, 20.1
 */
@Injectable()
export class ApiKeyAuthGuard implements CanActivate {
  private readonly logger = new Logger(ApiKeyAuthGuard.name);

  constructor(
    private readonly apiKeysService: ApiKeysService,
    private readonly rateLimitService: ApiKeyRateLimitService,
    private readonly subscriptionService: SubscriptionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse();

    // Extract Bearer token from Authorization header
    const authHeader = request.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException(
        'کلید API معتبر نیست. هدر Authorization با فرمت "Bearer <api-key>" الزامی است',
      );
    }

    const rawKey = authHeader.substring('Bearer '.length).trim();
    if (!rawKey) {
      throw new UnauthorizedException('کلید API خالی است');
    }

    // Validate API key and get userId
    const userId = await this.apiKeysService.validateApiKey(rawKey);
    if (!userId) {
      throw new UnauthorizedException('کلید API نامعتبر یا لغو شده است');
    }

    // Enforce Enterprise tier requirement (Requirement 20.1)
    const hasApiAccess = await this.subscriptionService.checkFeatureAccess(
      userId,
      'apiAccess',
    );
    if (!hasApiAccess) {
      throw new ForbiddenException(
        'دسترسی به API فقط برای کاربران Enterprise در دسترس است',
      );
    }

    // Enforce rate limiting (Requirement 20.4)
    const rateLimitResult = await this.rateLimitService.checkRateLimit(rawKey);

    // Set rate-limit headers (Requirement 20.5)
    response.setHeader('X-RateLimit-Limit', String(ApiKeyRateLimitService.LIMIT));
    response.setHeader('X-RateLimit-Remaining', String(rateLimitResult.remaining));
    response.setHeader('X-RateLimit-Reset', String(rateLimitResult.resetAt));

    if (!rateLimitResult.allowed) {
      response.setHeader('Retry-After', String(rateLimitResult.retryAfter));
      throw new ForbiddenException({
        statusCode: 429,
        message: 'محدودیت تعداد درخواست‌ها. لطفاً بعداً دوباره امتحان کنید',
        retryAfter: rateLimitResult.retryAfter,
      });
    }

    // Attach userId to request for downstream use
    (request as any).apiUserId = userId;
    (request as any).apiKey = rawKey;

    this.logger.debug(`API key validated for user ${userId}, ${rateLimitResult.remaining} requests remaining`);

    return true;
  }
}
