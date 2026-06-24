import { ConfigService } from '@nestjs/config';
import { UploadOptions, UploadResult, SignedUrlOptions, PurgeOptions, PurgeResult, CDNProvider, ImageOptimizationOptions, CDNStats, CacheTagOptions } from './cdn.types';
export declare class CDNService {
    private readonly configService;
    private readonly logger;
    private readonly arvancloudConfig;
    private readonly defaultProvider;
    constructor(configService: ConfigService);
    uploadFile(buffer: Buffer, options: UploadOptions, provider?: CDNProvider): Promise<UploadResult>;
    generateSignedUrl(key: string, options?: SignedUrlOptions, provider?: CDNProvider): Promise<string>;
    purgeCache(options: PurgeOptions, provider?: CDNProvider): Promise<PurgeResult>;
    deleteFile(key: string, provider?: CDNProvider): Promise<boolean>;
    getCacheHeaders(isPublic?: boolean, maxAge?: number): Record<string, string>;
    private uploadToArvanCloud;
    private generateArvanCloudSignedUrl;
    private purgeArvanCloudCache;
    private deleteFromArvanCloud;
    private generateFileKey;
    private formatMetadataHeaders;
    private makeHttpRequest;
    getOptimizedImageUrl(key: string, options?: ImageOptimizationOptions, provider?: CDNProvider): string;
    getStreamingUrl(key: string, quality?: 'auto' | '1080p' | '720p' | '480p', provider?: CDNProvider): string;
    purgeContentItem(contentKey: string, provider?: CDNProvider): Promise<PurgeResult>;
    purgeContentItems(contentKeys: string[], provider?: CDNProvider): Promise<PurgeResult>;
    generateCacheTags(options: CacheTagOptions): string[];
    purgeUserContent(userId: string, provider?: CDNProvider): Promise<PurgeResult>;
    getCDNStats(provider?: CDNProvider): Promise<CDNStats>;
    isFileSizeAllowed(size: number, provider?: CDNProvider): boolean;
    getDefaultCacheTTL(): number;
}
//# sourceMappingURL=cdn.service.d.ts.map