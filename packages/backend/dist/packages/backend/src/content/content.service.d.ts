import { Model } from 'mongoose';
import { ContentDocument } from '../schemas/content.schema';
import { UserDocument } from '../schemas/user.schema';
import { ContentIndexingService } from '../search/content-indexing.service';
export interface ContentListOptions {
    page?: number;
    limit?: number;
    status?: 'processing' | 'ready' | 'failed';
    visibility?: 'public' | 'private' | 'unlisted';
}
export interface UpdateContentDto {
    title?: string;
    description?: string;
    tags?: string[];
    category?: string;
    visibility?: 'public' | 'private' | 'unlisted';
    status?: 'processing' | 'ready' | 'failed';
}
export interface PaginatedContentResponse {
    items: ContentDocument[];
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
}
export declare class ContentService {
    private contentModel;
    private userModel;
    private readonly contentIndexingService;
    private readonly logger;
    constructor(contentModel: Model<ContentDocument>, userModel: Model<UserDocument>, contentIndexingService: ContentIndexingService);
    private apiBase;
    private rewriteMediaUrls;
    getExploreContent(options: {
        page?: number;
        limit?: number;
        category?: string;
        type?: 'image' | 'video';
    }): Promise<PaginatedContentResponse>;
    getContentByUsername(username: string, options?: ContentListOptions): Promise<PaginatedContentResponse>;
    getContentByUserId(userId: string, options?: ContentListOptions): Promise<PaginatedContentResponse>;
    getContentById(contentId: string): Promise<any>;
    incrementViews(contentId: string, isUnique?: boolean): Promise<void>;
    incrementEngagement(contentId: string, field: 'likes' | 'saves' | 'shares' | 'comments'): Promise<{
        [key: string]: number;
    }>;
    updateContent(contentId: string, userId: string, dto: UpdateContentDto): Promise<ContentDocument>;
    deleteContent(contentId: string, userId: string): Promise<void>;
    indexContent(content: ContentDocument): Promise<void>;
    removeContentFromIndex(contentId: string): Promise<void>;
}
//# sourceMappingURL=content.service.d.ts.map