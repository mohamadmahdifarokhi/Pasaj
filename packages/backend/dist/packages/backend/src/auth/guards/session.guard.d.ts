import { CanActivate, ExecutionContext } from '@nestjs/common';
import { SessionService } from '../session.service';
export declare class SessionGuard implements CanActivate {
    private readonly sessionService;
    constructor(sessionService: SessionService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
//# sourceMappingURL=session.guard.d.ts.map