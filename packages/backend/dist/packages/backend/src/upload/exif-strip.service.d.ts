export interface ExifStripResult {
    buffer: Buffer;
    stripped: boolean;
    originalSize: number;
    processedSize: number;
    message: string;
}
export declare class ExifStripService {
    private readonly logger;
    private readonly EXIF_CAPABLE_TYPES;
    stripExif(fileBuffer: Buffer, mimeType: string): Promise<ExifStripResult>;
    supportsExif(mimeType: string): boolean;
}
//# sourceMappingURL=exif-strip.service.d.ts.map