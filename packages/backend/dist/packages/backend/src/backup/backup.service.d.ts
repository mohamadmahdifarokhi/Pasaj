import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { Backup, BackupDocument, BackupType, BackupStatus } from '../schemas/backup.schema';
import { BackupStorageService } from './backup-storage.service';
export declare class BackupService {
    private readonly backupModel;
    private readonly configService;
    private readonly backupStorageService?;
    private readonly logger;
    constructor(backupModel: Model<BackupDocument>, configService: ConfigService, backupStorageService?: BackupStorageService);
    scheduledFullBackup(): Promise<void>;
    scheduledIncrementalBackup(): Promise<void>;
    scheduledCleanup(): Promise<void>;
    createFullBackup(): Promise<Backup>;
    createIncrementalBackup(): Promise<Backup>;
    listBackups(options?: {
        type?: BackupType;
        status?: BackupStatus;
        limit?: number;
        skip?: number;
    }): Promise<{
        backups: Backup[];
        total: number;
    }>;
    getBackupById(id: string): Promise<Backup | null>;
    cleanupExpiredBackups(): Promise<number>;
    private runBackup;
    private uploadToRemoteStorage;
    protected runMongodump(mongoUri: string, outputDir: string): Promise<void>;
    protected compressBackup(parentDir: string, dirName: string, outputPath: string): Promise<void>;
    private calculateDirectorySize;
    private calculateFileChecksum;
    private calculateDirectoryChecksum;
    private getFilesRecursively;
    private extractDatabaseName;
    private getBackupPath;
    private getRetentionDays;
    private alertBackupFailure;
}
//# sourceMappingURL=backup.service.d.ts.map