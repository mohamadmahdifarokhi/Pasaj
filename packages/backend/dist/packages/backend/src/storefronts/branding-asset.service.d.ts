import { ConfigService } from '@nestjs/config';
export type BrandingAssetType = 'logo' | 'cover' | 'favicon';
export declare class BrandingAssetService {
    private readonly configService;
    private readonly logger;
    private readonly uploadDir;
    private readonly publicBase;
    private readonly MAX_SIZE;
    private readonly ALLOWED_MIME;
    private readonly DIMENSIONS;
    constructor(configService: ConfigService);
    uploadBrandingImage(buffer: Buffer, mimeType: string, userId: string, type: BrandingAssetType): Promise<{
        url: string;
        width: number;
        height: number;
        size: number;
    }>;
}
//# sourceMappingURL=branding-asset.service.d.ts.map