import { BackupService } from './backup.service';
export declare class BackupController {
    private readonly backupService;
    constructor(backupService: BackupService);
    listBackups(type?: string, status?: string, limit?: string, skip?: string): Promise<{
        backups: import("../schemas/backup.schema").Backup[];
        total: number;
        limit: number;
        skip: number;
    }>;
    getBackup(id: string): Promise<import("../schemas/backup.schema").Backup>;
    triggerFullBackup(): Promise<{
        message: string;
        backup: import("../schemas/backup.schema").Backup;
    }>;
    triggerIncrementalBackup(): Promise<{
        message: string;
        backup: import("../schemas/backup.schema").Backup;
    }>;
}
//# sourceMappingURL=backup.controller.d.ts.map