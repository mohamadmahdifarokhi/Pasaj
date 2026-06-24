export interface VideoMetadata {
    duration: number;
    resolution: {
        width: number;
        height: number;
    };
    size: number;
    format: string;
    codec: string;
    bitrate?: number;
    frameRate?: number;
    audioCodec?: string;
    audioBitrate?: number;
}
export interface ImageMetadata {
    resolution: {
        width: number;
        height: number;
    };
    size: number;
    format: string;
    colorSpace?: string;
    hasAlpha?: boolean;
}
export type MediaMetadata = VideoMetadata | ImageMetadata;
export declare class MetadataExtractionService {
    private readonly logger;
    extractVideoMetadata(filePath: string): Promise<VideoMetadata>;
    extractImageMetadata(filePath: string): Promise<ImageMetadata>;
    extractMetadata(filePath: string, type?: 'video' | 'image'): Promise<MediaMetadata>;
    isFFprobeAvailable(): Promise<boolean>;
    private formatBytes;
}
//# sourceMappingURL=metadata-extraction.service.d.ts.map