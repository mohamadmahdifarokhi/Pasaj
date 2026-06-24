export type ContentType = 'video' | 'image';
export type ContentSource = 'upload' | 'instagram' | 'scrape';
export type ContentStatus = 'processing' | 'ready' | 'failed';
export type ContentVisibility = 'public' | 'private' | 'unlisted';
export interface Content {
    id: string;
    userId: string;
    type: ContentType;
    title: string;
    description?: string;
    caption?: string;
    source: ContentSource;
    sourceMetadata?: SourceMetadata;
    media: MediaFiles;
    metadata: MediaMetadata;
    products: ProductLink[];
    tags: string[];
    category?: string;
    status: ContentStatus;
    visibility: ContentVisibility;
    analytics: ContentAnalytics;
    createdAt: Date;
    updatedAt: Date;
    publishedAt?: Date;
}
export interface SourceMetadata {
    instagramUrl?: string;
    instagramId?: string;
    originalCaption?: string;
    originalDate?: Date;
}
export interface MediaFiles {
    original: MediaFile;
    processed?: MediaFile[];
    thumbnail: string;
}
export interface MediaFile {
    url: string;
    cdnUrl: string;
    size: number;
    quality?: string;
    resolution?: string;
}
export interface MediaMetadata {
    duration?: number;
    resolution: {
        width: number;
        height: number;
    };
    size: number;
    format: string;
    codec?: string;
}
export interface ProductLink {
    productId: string;
    timestamp?: number;
    position?: {
        x: number;
        y: number;
    };
}
export interface ContentAnalytics {
    views: number;
    uniqueViews: number;
    averageWatchTime?: number;
    completionRate?: number;
}
//# sourceMappingURL=content.types.d.ts.map