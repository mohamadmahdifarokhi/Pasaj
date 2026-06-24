import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { SessionService } from '../session.service';

/**
 * Session guard for protecting routes that require active session
 * Requirement: 19.7 - Session-based authentication
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly sessionService: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const sessionId = request.cookies?.['session_id'];

    if (!sessionId) {
      throw new UnauthorizedException('نشست فعالی یافت نشد');
    }

    const sessionData = await this.sessionService.getSession(sessionId);

    if (!sessionData) {
      throw new UnauthorizedException('نشست نامعتبر یا منقضی شده است');
    }

    // Attach session data to request
    request.session = sessionData;
    request.sessionId = sessionId;

    return true;
  }
}
