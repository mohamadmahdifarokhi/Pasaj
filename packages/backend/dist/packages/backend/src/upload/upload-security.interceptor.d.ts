import { NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { FileUploadSecurityService } from './file-upload-security.service';
export declare class UploadSecurityInterceptor implements NestInterceptor {
    private readonly fileUploadSecurityService;
    constructor(fileUploadSecurityService: FileUploadSecurityService);
    intercept(context: ExecutionContext, next: CallHandler): Observable<any>;
}
//# sourceMappingURL=upload-security.interceptor.d.ts.map