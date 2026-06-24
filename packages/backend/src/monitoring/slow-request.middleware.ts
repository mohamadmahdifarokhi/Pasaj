import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { SLOW_REQUEST_THRESHOLD_MS } from './monitoring.service';

/**
 * Middleware that logs slow requests exceeding the threshold.
 * Requirement 23.2: Monitor database query performance and log slow queries exceeding 1 second.
 * This middleware handles the HTTP layer equivalent.
 */
@Injectable()
export class SlowRequestMiddleware implements NestMiddleware {
  private readonly logger = new Logger(SlowRequestMiddleware.name);

  use(req: Request, res: Response, next: NextFunction): void {
    const startTime = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      if (duration >= SLOW_REQUEST_THRESHOLD_MS) {
        this.logger.warn(
          `[SLOW REQUEST] ${req.method} ${req.originalUrl} - ${duration}ms (status: ${res.statusCode})`,
        );
      }
    });

    next();
  }
}
