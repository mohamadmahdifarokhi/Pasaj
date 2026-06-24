import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { FileUploadSecurityService } from './file-upload-security.service';

/**
 * Upload Security Interceptor
 * Adds security headers to all file upload responses
 * Requirements: 22.1 (security headers)
 */
@Injectable()
export class UploadSecurityInterceptor implements NestInterceptor {
  constructor(
    private readonly fileUploadSecurityService: FileUploadSecurityService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      tap(() => {
        const response = context.switchToHttp().getResponse();
        const securityHeaders = this.fileUploadSecurityService.getUploadSecurityHeaders();

        // Apply security headers to the response
        Object.entries(securityHeaders).forEach(([header, value]) => {
          response.setHeader(header, value);
        });
      }),
    );
  }
}
