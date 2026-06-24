import { Model } from 'mongoose';
import { ShortLinkDocument } from '../schemas/short-link.schema';
export interface CreateShortLinkDto {
    targetUrl: string;
    userId: string;
    alias?: string;
}
export interface ShortLinkResult {
    code: string;
    shortUrl: string;
    targetUrl: string;
    createdAt?: Date;
}
export declare class ShortLinkService {
    private readonly shortLinkModel;
    private readonly logger;
    static readonly CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    static readonly CODE_LENGTH = 5;
    static readonly MAX_RETRIES = 10;
    static readonly BASE_URL = "https://pasaj.ir";
    constructor(shortLinkModel: Model<ShortLinkDocument>);
    generateCode(): string;
    createShortLink(dto: CreateShortLinkDto): Promise<ShortLinkResult>;
    private createWithAlias;
    resolve(codeOrAlias: string): Promise<string>;
    getUserShortLinks(userId: string): Promise<ShortLinkResult[]>;
    deactivate(code: string, userId: string): Promise<void>;
    codeExists(code: string): Promise<boolean>;
}
//# sourceMappingURL=short-link.service.d.ts.map