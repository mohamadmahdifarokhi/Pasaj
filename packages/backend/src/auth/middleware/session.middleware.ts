import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { SessionService } from '../session.service';

/**
 * Session middleware for request authentication
 * Requirement: 19.7 - Session management with automatic refresh
 */
@Injectable()
export class SessionMiddleware implements NestMiddleware {
  private readonly logger = new Logger(SessionMiddleware.name);

  constructor(private readonly sessionService: SessionService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    // Extract session ID from cookie
    const sessionId = req.cookies?.['session_id'];

    if (!sessionId) {
      // No session ID, continue without session
      return next();
    }

    try {
      // Validate and get session data
      const sessionData = await this.sessionService.getSession(sessionId);

      if (!sessionData) {
        // Session not found or expired, clear cookie
        res.clearCookie('session_id');
        this.logger.debug(`Invalid session ID: ${sessionId}`);
        return next();
      }

      // Attach session data to request
      (req as any).session = sessionData;
      (req as any).sessionId = sessionId;

      // Refresh session TTL on activity
      await this.sessionService.refreshSession(sessionId);

      this.logger.debug(`Session validated and refreshed for user: ${sessionData.userId}`);
    } catch (error) {
      this.logger.error('Error processing session:', error);
      // Clear invalid session cookie
      res.clearCookie('session_id');
    }

    next();
  }
}
