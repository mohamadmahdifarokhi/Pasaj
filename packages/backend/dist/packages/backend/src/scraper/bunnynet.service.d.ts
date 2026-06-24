import { ConfigService } from '@nestjs/config';
import { BunnyNetUploadResult } from './scraper.types';
export declare class BunnyNetService {
    private readonly configService;
    private readonly logger;
    private readonly apiKey;
    private readonly storageZoneName;
    private readonly storageZonePassword;
    private readonly region;
    private readonly publicUrl;
    private readonly pullZoneId;
    private readonly storageApiUrls;
    constructor(configService: ConfigService);
    uploadFile(buffer: Buffer, fileName: string, contentType: string, directory?: string): Promise<BunnyNetUploadResult>;
    downloadAndUpload(sourceUrl: string, fileName: string, contentType: string, directory?: string): Promise<BunnyNetUploadResult>;
    deleteFile(key: string): Promise<boolean>;
    purgeUrl(cdnUrl: string): Promise<boolean>;
    purgePullZone(): Promise<boolean>;
    getPublicUrl(key: string): string;
    verifyChecksum(buffer: Buffer, expectedChecksum: string): boolean;
    private generateFileKey;
    private downloadFile;
    private makeHttpRequest;
}
//# sourceMappingURL=bunnynet.service.d.ts.map