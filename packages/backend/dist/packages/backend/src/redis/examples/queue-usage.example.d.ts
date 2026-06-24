import { Queue } from 'bull';
import { Job } from 'bull';
import { UploadProcessingJobData, VideoCompressionJobData, ContentReplicationJobData, UploadProcessingJobResult, VideoCompressionJobResult, ContentReplicationJobResult } from '../types/queue.types';
export declare class UploadProcessingService {
    private readonly uploadQueue;
    constructor(uploadQueue: Queue<UploadProcessingJobData>);
    queueUploadProcessing(data: UploadProcessingJobData): Promise<string>;
    getJobStatus(jobId: string): Promise<any>;
}
export declare class UploadProcessingProcessor {
    handleUploadProcessing(job: Job<UploadProcessingJobData>): Promise<UploadProcessingJobResult>;
}
export declare class VideoCompressionService {
    private readonly videoQueue;
    constructor(videoQueue: Queue<VideoCompressionJobData>);
    queueVideoCompression(contentId: string, userId: string, videoUrl: string, quality?: 'low' | 'medium' | 'high'): Promise<string>;
    queueBatchCompression(videos: Array<{
        contentId: string;
        userId: string;
        videoUrl: string;
    }>): Promise<string[]>;
}
export declare class VideoCompressionProcessor {
    handleVideoCompression(job: Job<VideoCompressionJobData>): Promise<VideoCompressionJobResult>;
}
export declare class ContentReplicationService {
    private readonly replicationQueue;
    constructor(replicationQueue: Queue<ContentReplicationJobData>);
    queueReplication(contentId: string, userId: string, sourceUrl: string, sourceServer: 'iran' | 'foreign', priority?: 'high' | 'normal' | 'low'): Promise<string>;
    getQueueStats(): Promise<{
        waiting: number;
        active: number;
        completed: number;
        failed: number;
        delayed: number;
        total: number;
    }>;
}
export declare class ContentReplicationProcessor {
    handleContentReplication(job: Job<ContentReplicationJobData>): Promise<ContentReplicationJobResult>;
}
//# sourceMappingURL=queue-usage.example.d.ts.map