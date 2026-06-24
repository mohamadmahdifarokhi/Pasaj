export type CompressionAlgorithm = 'gzip' | 'brotli' | 'none';
export interface CompressionResult {
    data: Buffer;
    algorithm: CompressionAlgorithm;
    originalSize: number;
    compressedSize: number;
    compressionRatio: number;
}
export declare class TransferCompressionService {
    private readonly logger;
    private static readonly MIN_SIZE_BYTES;
    private static readonly ALREADY_COMPRESSED_TYPES;
    compress(data: Buffer, contentType: string, algorithm?: CompressionAlgorithm): Promise<CompressionResult>;
    decompress(data: Buffer, algorithm: CompressionAlgorithm): Promise<Buffer>;
    compressPayload(payload: object): Promise<{
        buffer: Buffer;
        contentEncoding: string;
        originalSize: number;
        compressedSize: number;
    }>;
    decompressPayload<T>(data: Buffer, algorithm: CompressionAlgorithm): Promise<T>;
    calculateBandwidthSavings(results: CompressionResult[]): {
        totalOriginalBytes: number;
        totalCompressedBytes: number;
        savedBytes: number;
        savedPercent: number;
    };
    private selectAlgorithm;
}
//# sourceMappingURL=transfer-compression.service.d.ts.map