export interface QuarantineRecord {
    originalPath: string;
    quarantinePath: string;
    fileHash: string;
    reason: string;
    quarantinedAt: Date;
    userId?: string;
    originalFilename?: string;
}
export declare class FileQuarantineService {
    private readonly logger;
    private readonly QUARANTINE_DIR;
    private readonly quarantineLog;
    constructor();
    quarantineBuffer(fileBuffer: Buffer, reason: string, userId?: string, originalFilename?: string): Promise<QuarantineRecord>;
    quarantineFile(filePath: string, reason: string, userId?: string, originalFilename?: string): Promise<QuarantineRecord>;
    getQuarantineLog(): QuarantineRecord[];
    getQuarantineLogForUser(userId: string): QuarantineRecord[];
    isHashQuarantined(fileHash: string): boolean;
    calculateHash(buffer: Buffer): string;
    private ensureQuarantineDirExists;
}
//# sourceMappingURL=file-quarantine.service.d.ts.map