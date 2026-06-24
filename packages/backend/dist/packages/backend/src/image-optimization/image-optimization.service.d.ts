export interface ImageOptimizationOptions {
    convertToWebP?: boolean;
    generateResponsiveSizes?: boolean;
    optimizeJpegPng?: boolean;
    quality?: number;
}
export interface ResponsiveImageSize {
    name: string;
    width: number;
    outputPath: string;
    size: number;
    format: string;
}
export interface ImageOptimizationResult {
    success: boolean;
    originalPath?: string;
    webpPath?: string;
    responsiveSizes?: ResponsiveImageSize[];
    optimizedPath?: string;
    metadata?: {
        originalSize: number;
        optimizedSize: number;
        reductionPercent: number;
        resolution: {
            width: number;
            height: number;
        };
        format: string;
    };
    error?: string;
}
export declare class ImageOptimizationService {
    private readonly logger;
    optimizeImage(inputPath: string, options?: ImageOptimizationOptions): Promise<ImageOptimizationResult>;
    convertToWebP(inputPath: string, outputPath: string, quality?: number): Promise<void>;
    generateResponsiveSizes(inputPath: string, outputDir: string, quality?: number, useWebP?: boolean): Promise<ResponsiveImageSize[]>;
    optimizeJpeg(inputPath: string, outputPath: string, quality?: number): Promise<void>;
    optimizePng(inputPath: string, outputPath: string): Promise<void>;
    extractImageMetadata(imagePath: string): Promise<{
        resolution: {
            width: number;
            height: number;
        };
        format: string;
        size: number;
    }>;
    cleanupTempFiles(dirPath: string): Promise<void>;
}
//# sourceMappingURL=image-optimization.service.d.ts.map