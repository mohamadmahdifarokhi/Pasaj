import { Request, Response } from 'express';
export declare class MediaProxyController {
    private readonly logger;
    private readonly cache;
    private readonly CACHE_TTL;
    private readonly IG_HEADERS;
    clearCache(): {
        cleared: number;
    };
    private decodeHtmlEntities;
    private isAllowed;
    proxyVideo(url: string, req: Request, res: Response): Promise<void>;
    proxyMedia(url: string, res: Response): Promise<Response<any, Record<string, any>>>;
}
//# sourceMappingURL=media-proxy.controller.d.ts.map