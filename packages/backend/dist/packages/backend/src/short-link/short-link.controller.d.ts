import { Response } from 'express';
import { ShortLinkService, CreateShortLinkDto } from './short-link.service';
export declare class ShortLinkController {
    private readonly shortLinkService;
    constructor(shortLinkService: ShortLinkService);
    createShortLink(dto: CreateShortLinkDto): Promise<import("./short-link.service").ShortLinkResult>;
    resolveShortLink(codeOrAlias: string, res: Response): Promise<void>;
    getUserShortLinks(userId: string): Promise<import("./short-link.service").ShortLinkResult[]>;
    deactivateShortLink(code: string, userId: string): Promise<{
        message: string;
    }>;
}
//# sourceMappingURL=short-link.controller.d.ts.map