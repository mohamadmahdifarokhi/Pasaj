import { ContentService, UpdateContentDto } from './content.service';
export declare class ContentController {
    private readonly contentService;
    constructor(contentService: ContentService);
    getExploreContent(page: number, limit: number, category?: string, type?: 'image' | 'video'): Promise<import("./content.service").PaginatedContentResponse>;
    getContentByUsername(username: string, page: number, limit: number, status?: 'processing' | 'ready' | 'failed', visibility?: 'public' | 'private' | 'unlisted'): Promise<import("./content.service").PaginatedContentResponse>;
    getContentById(id: string): Promise<any>;
    likeContent(id: string): Promise<{
        [key: string]: number;
    }>;
    saveContent(id: string): Promise<{
        [key: string]: number;
    }>;
    shareContent(id: string): Promise<{
        [key: string]: number;
    }>;
    updateContent(id: string, req: any, body: UpdateContentDto): Promise<{
        success: boolean;
        content: import("../schemas").ContentDocument;
    }>;
    deleteContent(id: string, req: any): Promise<{
        success: boolean;
        message: string;
    }>;
}
//# sourceMappingURL=content.controller.d.ts.map