import { Document, Types } from 'mongoose';
export type ContentDocument = Content & Document;
export declare class Content {
    userId: Types.ObjectId;
    type: 'video' | 'image';
    title: string;
    description?: string;
    caption?: string;
    source: 'upload' | 'instagram' | 'scrape';
    sourceMetadata?: {
        instagramUrl?: string;
        instagramId?: string;
        originalCaption?: string;
        originalDate?: Date;
        instagramLikes?: number;
        instagramComments?: number;
        instagramViews?: number;
        instagramSaves?: number;
        videoUrl?: string;
        instagramCommentsData?: Array<{
            username: string;
            text: string;
            likes: number;
            timestamp: string;
            source: string;
        }>;
        externalPlatform?: string;
        externalLikes?: number;
        externalComments?: number;
        externalViews?: number;
        externalSaves?: number;
        externalShares?: number;
    };
    media: {
        original: {
            url: string;
            cdnUrl: string;
            size: number;
        };
        processed?: Array<{
            url: string;
            cdnUrl: string;
            size: number;
            quality?: string;
            resolution?: string;
        }>;
        thumbnail: string;
    };
    metadata: {
        duration?: number;
        resolution: {
            width: number;
            height: number;
        };
        size: number;
        format: string;
        codec?: string;
    };
    products: Array<{
        productId: Types.ObjectId;
        timestamp?: number;
        position?: {
            x: number;
            y: number;
        };
    }>;
    tags: string[];
    category?: string;
    status: 'processing' | 'ready' | 'failed';
    errorMessage?: string;
    errorHistory: string[];
    visibility: 'public' | 'private' | 'unlisted';
    analytics: {
        views: number;
        uniqueViews: number;
        averageWatchTime?: number;
        completionRate?: number;
        likes: number;
        comments: number;
        saves: number;
        shares: number;
    };
    publishedAt?: Date;
    userEdited?: {
        title?: boolean;
        description?: boolean;
        tags?: boolean;
        category?: boolean;
    };
}
export declare const ContentSchema: import("mongoose").Schema<Content, import("mongoose").Model<Content, any, any, any, Document<unknown, any, Content, any, {}> & Content & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Content, Document<unknown, {}, import("mongoose").FlatRecord<Content>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Content> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=content.schema.d.ts.map