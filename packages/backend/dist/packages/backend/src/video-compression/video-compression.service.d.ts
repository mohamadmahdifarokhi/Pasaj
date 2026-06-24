import { Queue } from 'bull';
export interface VideoCompressionJob {
    contentId: string;
    inputUrl: string;
    quality: 'low' | 'medium' | 'high';
    userId: string;
}
export interface VideoVariant {
    outputPath: string;
    resolution: string;
    width: number;
    height: number;
    size: number;
}
export interface CompressionResult {
    success: boolean;
    outputPath?: string;
    thumbnailPath?: string;
    variants?: VideoVariant[];
    metadata?: {
        duration: number;
        resolution: {
            width: number;
            height: number;
        };
        size: number;
        codec: string;
    };
    error?: string;
}
export declare class VideoCompressionService {
    private readonly compressionQueue;
    private readonly logger;
    constructor(compressionQueue: Queue<VideoCompressionJob>);
    queueCompression(job: VideoCompressionJob): Promise<string>;
    compressVideo(inputPath: string, quality: 'low' | 'medium' | 'high'): Promise<CompressionResult>;
    generateMultiResolutionVariants(inputPath: string, quality: 'low' | 'medium' | 'high'): Promise<CompressionResult>;
    generateThumbnail(inputPath: string, outputPath: string): Promise<void>;
    extractMetadata(videoPath: string): Promise<{
        duration: number;
        resolution: {
            width: number;
            height: number;
        };
        size: number;
        codec: string;
    }>;
    private getQualitySettings;
    private parseFFmpegError;
    cleanupTempFiles(dirPath: string): Promise<void>;
}
//# sourceMappingURL=video-compression.service.d.ts.map