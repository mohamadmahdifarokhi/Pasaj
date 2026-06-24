import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    // Skip CSRF check for GET, HEAD, OPTIONS requests
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      return true;
    }

    // Get CSRF token from cookie
    const csrfCookie = request.cookies?.['csrf_token'];

    // Get CSRF token from header
    const csrfHeader = request.headers['x-csrf-token'] as string;

    // Verify both tokens exist and match (double-submit cookie pattern)
    if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
      throw new ForbiddenException('توکن CSRF نامعتبر است');
    }

    return true;
  }
}
