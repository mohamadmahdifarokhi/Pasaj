import { NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
export interface CspDirectives {
    defaultSrc: string[];
    scriptSrc: string[];
    styleSrc: string[];
    imgSrc: string[];
    fontSrc: string[];
    connectSrc: string[];
    mediaSrc: string[];
    objectSrc: string[];
    frameSrc: string[];
    baseUri: string[];
    formAction: string[];
    frameAncestors: string[];
    upgradeInsecureRequests: boolean;
}
export declare function getDefaultCspDirectives(): CspDirectives;
export declare function buildCspHeaderValue(directives: CspDirectives): string;
export declare class CspMiddleware implements NestMiddleware {
    private readonly cspHeaderValue;
    constructor();
    use(_req: Request, res: Response, next: NextFunction): void;
}
//# sourceMappingURL=csp.middleware.d.ts.map