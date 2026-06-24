import { Model } from 'mongoose';
import { Job } from 'bull';
import { VideoCompressionService, VideoCompressionJob } from './video-compression.service';
import { ContentDocument } from '../schemas/content.schema';
import { ProcessingJobDocument } from '../schemas/processing-job.schema';
import { CDNService } from '../cdn/cdn.service';
import { MetadataExtractionService } from '../metadata/metadata-extraction.service';
import { NotificationService } from '../notifications/notification.service';
import { WatermarkService } from '../watermark/watermark.service';
import { ContentIndexingService } from '../search/content-indexing.service';
export declare class VideoCompressionProcessor {
    private readonly compressionService;
    private readonly contentModel;
    private readonly processingJobModel;
    private readonly cdnService;
    private readonly metadataService;
    private readonly notificationService;
    private readonly watermarkService;
    private readonly contentIndexingService;
    private readonly logger;
    constructor(compressionService: VideoCompressionService, contentModel: Model<ContentDocument>, processingJobModel: Model<ProcessingJobDocument>, cdnService: CDNService, metadataService: MetadataExtractionService, notificationService: NotificationService, watermarkService: WatermarkService, contentIndexingService: ContentIndexingService);
    onActive(job: Job<VideoCompressionJob>): Promise<void>;
    handleCompression(job: Job<VideoCompressionJob>): Promise<{
        success: boolean;
        contentId: string;
        variantsGenerated: number;
        totalCompressedSize: number;
        originalSize: number;
        reductionPercent: number;
        thumbnailUrl: string;
        variants: any[];
        processingTime: number;
        queueTime: number;
        totalTime: number;
    }>;
    private downloadVideo;
    onCompleted(job: Job<VideoCompressionJob>, result: any): void;
    onFailed(job: Job<VideoCompressionJob>, error: Error): void;
}
//# sourceMappingURL=video-compression.processor.d.ts.map