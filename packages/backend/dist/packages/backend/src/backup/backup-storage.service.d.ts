import { ConfigService } from '@nestjs/config';
export interface S3BackupStorageConfig {
    endpoint: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
    region: string;
    prefix: string;
}
export interface UploadResult {
    key: string;
    url: string;
    sizeBytes: number;
    checksum: string;
    uploadedAt: Date;
}
export declare class BackupStorageService {
    private readonly configService;
    private readonly logger;
    constructor(configService: ConfigService);
    uploadBackup(filePath: string): Promise<UploadResult>;
    listBackups(): Promise<string[]>;
    deleteBackup(key: string): Promise<void>;
    isConfigured(): Promise<boolean>;
    protected putObject(config: S3BackupStorageConfig, key: string, body: Buffer, contentMd5: string): Promise<void>;
    protected listObjects(config: S3BackupStorageConfig): Promise<string[]>;
    protected deleteObject(config: S3BackupStorageConfig, key: string): Promise<void>;
    private parseListObjectsResponse;
    private getSignatureKey;
    private buildObjectUrl;
    getStorageConfig(): S3BackupStorageConfig;
}
//# sourceMappingURL=backup-storage.service.d.ts.map