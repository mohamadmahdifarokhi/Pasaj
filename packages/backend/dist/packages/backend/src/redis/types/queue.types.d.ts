export interface UploadProcessingJobData {
    uploadSessionId: string;
    userId: string;
    fileUrl: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    contentType: 'video' | 'image';
}
export interface VideoCompressionJobData {
    contentId: string;
    userId: string;
    videoUrl: string;
    quality: 'low' | 'medium' | 'high';
    targetResolutions: ('480p' | '720p' | '1080p')[];
    generateThumbnail: boolean;
}
export interface ContentReplicationJobData {
    contentId: string;
    userId: string;
    sourceUrl: string;
    sourceServer: 'iran' | 'foreign';
    targetServer: 'iran' | 'foreign';
    priority: 'high' | 'normal' | 'low';
}
export interface UploadProcessingJobResult {
    contentId: string;
    status: 'success' | 'failed';
    processedUrl?: string;
    thumbnailUrl?: string;
    error?: string;
}
export interface VideoCompressionJobResult {
    contentId: string;
    status: 'success' | 'failed';
    variants?: {
        quality: string;
        url: string;
        size: number;
        resolution: string;
    }[];
    thumbnailUrl?: string;
    error?: string;
}
export interface ContentReplicationJobResult {
    contentId: string;
    status: 'success' | 'failed';
    replicatedUrl?: string;
    checksum?: string;
    error?: string;
}
//# sourceMappingURL=queue.types.d.ts.map