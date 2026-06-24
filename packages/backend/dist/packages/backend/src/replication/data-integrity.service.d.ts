export interface ChecksumVerificationResult {
    contentId: string;
    fileUrl: string;
    expectedChecksum: string;
    actualChecksum: string;
    verified: boolean;
    downloadedBytes: number;
}
export declare class DataIntegrityService {
    private readonly logger;
    calculateChecksum(data: Buffer): string;
    calculateChecksumFromString(data: string): string;
    compareChecksums(a: string, b: string): boolean;
    verifyRemoteFile(contentId: string, fileUrl: string, expectedChecksum: string): Promise<ChecksumVerificationResult>;
    verifyBuffer(contentId: string, buffer: Buffer, expectedChecksum: string): {
        verified: boolean;
        actualChecksum: string;
    };
    verifyBatch(items: Array<{
        contentId: string;
        fileUrl: string;
        expectedChecksum: string;
    }>, concurrency?: number): Promise<{
        results: ChecksumVerificationResult[];
        totalVerified: number;
        totalFailed: number;
        failedItems: string[];
    }>;
    private downloadToBuffer;
}
//# sourceMappingURL=data-integrity.service.d.ts.map