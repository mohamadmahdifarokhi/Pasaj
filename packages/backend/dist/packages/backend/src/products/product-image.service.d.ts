import { ConfigService } from '@nestjs/config';
import { CDNService } from '../cdn/cdn.service';
export declare class ProductImageService {
    private readonly cdnService;
    private readonly configService;
    private readonly logger;
    private readonly THUMBNAIL_WIDTH;
    private readonly THUMBNAIL_HEIGHT;
    private readonly MAX_IMAGE_SIZE;
    private readonly ALLOWED_FORMATS;
    constructor(cdnService: CDNService, configService: ConfigService);
    uploadProductImage(buffer: Buffer, fileName: string, userId: string): Promise<{
        originalUrl: string;
        thumbnailUrl: string;
        width: number;
        height: number;
        size: number;
    }>;
    generateThumbnail(buffer: Buffer): Promise<Buffer>;
    deleteProductImages(imageUrls: string[]): Promise<void>;
    private extractKeyFromUrl;
    validateImageFile(buffer: Buffer, mimeType: string): void;
    private formatBytes;
}
//# sourceMappingURL=product-image.service.d.ts.map