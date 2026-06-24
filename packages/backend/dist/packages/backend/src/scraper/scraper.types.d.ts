export interface ScraperConfig {
    iranServerUrl: string;
    iranServerApiKey: string;
    foreignServerUrl: string;
    foreignServerApiKey: string;
    healthCheckIntervalMs: number;
    syncTimeoutMs: number;
}
export interface BunnyNetConfig {
    apiKey: string;
    storageZoneName: string;
    storageZonePassword: string;
    region: string;
    publicUrl: string;
    pullZoneId: string;
}
export interface ImportJob {
    id: string;
    userId: string;
    source: 'instagram' | 'youtube' | 'tiktok';
    sourceUsername: string;
    options: ImportOptions;
    status: ImportJobStatus;
    progress: ImportProgress;
    items: ImportedItem[];
    errors: ImportError[];
    server: 'iran' | 'foreign';
    createdAt: Date;
    startedAt?: Date;
    completedAt?: Date;
}
export interface ImportOptions {
    contentTypes: ('posts' | 'reels' | 'stories')[];
    dateRange?: {
        start: Date;
        end: Date;
    };
    maxItems?: number;
    includeCarousels: boolean;
}
export type ImportJobStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
export interface ImportProgress {
    total: number;
    completed: number;
    failed: number;
    currentItem?: string;
}
export interface ImportedItem {
    sourceId: string;
    sourceUrl: string;
    contentId?: string;
    status: 'pending' | 'downloading' | 'processing' | 'completed' | 'failed';
    error?: string;
    checksumSha256?: string;
    bunnyNetUrl?: string;
}
export interface ImportError {
    item: string;
    error: string;
    timestamp: Date;
}
export interface ReplicationJob {
    contentId: string;
    sourceServer: 'iran' | 'foreign';
    targetServer: 'iran' | 'foreign';
    fileUrl: string;
    fileName: string;
    contentType: string;
    checksumSha256: string;
    priority: 'high' | 'normal' | 'low';
    createdAt: Date;
    attempts: number;
    lastAttemptAt?: Date;
    completedAt?: Date;
    status: 'pending' | 'in_progress' | 'completed' | 'failed';
}
export interface ReplicationResult {
    success: boolean;
    contentId: string;
    bunnyNetUrl?: string;
    checksumVerified: boolean;
    error?: string;
}
export interface ServerHealthStatus {
    server: 'iran' | 'foreign';
    isHealthy: boolean;
    lastCheckedAt: Date;
    responseTimeMs?: number;
    error?: string;
}
export interface ContentSyncPayload {
    contentId: string;
    userId: string;
    type: 'video' | 'image';
    title: string;
    description?: string;
    bunnyNetUrl: string;
    thumbnailUrl?: string;
    checksumSha256: string;
    metadata: {
        size: number;
        format: string;
        duration?: number;
        resolution?: {
            width: number;
            height: number;
        };
    };
    sourceMetadata?: {
        instagramUrl?: string;
        instagramId?: string;
        originalCaption?: string;
        originalDate?: Date;
    };
    syncedAt: Date;
}
export interface BunnyNetUploadResult {
    url: string;
    cdnUrl: string;
    key: string;
    size: number;
    checksumSha256: string;
}
//# sourceMappingURL=scraper.types.d.ts.map