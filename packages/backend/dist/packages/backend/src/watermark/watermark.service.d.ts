import { Model } from 'mongoose';
import { UserDocument } from '../schemas/user.schema';
export interface WatermarkOptions {
    position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
    padding?: number;
    opacity?: number;
}
export declare class WatermarkService {
    private readonly userModel;
    private readonly logger;
    private readonly watermarkPath;
    constructor(userModel: Model<UserDocument>);
    shouldApplyWatermark(userId: string): Promise<boolean>;
    applyWatermarkToVideo(inputPath: string, outputPath: string, options?: WatermarkOptions): Promise<void>;
    applyWatermarkToImage(inputPath: string, outputPath: string, options?: WatermarkOptions): Promise<void>;
    applyWatermarkToVariants(variants: {
        path: string;
        resolution: string;
    }[], userId: string): Promise<{
        path: string;
        resolution: string;
    }[]>;
    private getOverlayPosition;
    private ensureWatermarkExists;
    private createDefaultWatermark;
    getWatermarkPath(): string;
}
//# sourceMappingURL=watermark.service.d.ts.map