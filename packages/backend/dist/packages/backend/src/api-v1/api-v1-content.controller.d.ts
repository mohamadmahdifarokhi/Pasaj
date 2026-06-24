import { Request } from 'express';
import { ContentService } from '../content/content.service';
export declare class ApiV1ContentController {
    private readonly contentService;
    constructor(contentService: ContentService);
    listContent(req: Request, page: number, limit: number, status?: 'processing' | 'ready' | 'failed', visibility?: 'public' | 'private' | 'unlisted'): Promise<{
        data: {
            id: any;
            type: any;
            title: any;
            description: any;
            status: any;
            visibility: any;
            tags: any;
            category: any;
            media: any;
            analytics: any;
            createdAt: any;
            updatedAt: any;
        }[];
        pagination: {
            total: number;
            page: number;
            limit: number;
            hasMore: boolean;
        };
    }>;
    getContent(req: Request, id: string): Promise<{
        id: any;
        type: any;
        title: any;
        description: any;
        status: any;
        visibility: any;
        tags: any;
        category: any;
        media: any;
        analytics: any;
        createdAt: any;
        updatedAt: any;
    }>;
    updateContent(req: Request, id: string, body: {
        title?: string;
        description?: string;
        tags?: string[];
        category?: string;
        visibility?: 'public' | 'private' | 'unlisted';
    }): Promise<{
        id: any;
        title: string;
        description: string;
        tags: string[];
        category: string;
        visibility: "public" | "private" | "unlisted";
        status: "ready" | "failed" | "processing";
        updatedAt: any;
    }>;
    deleteContent(req: Request, id: string): Promise<void>;
}
//# sourceMappingURL=api-v1-content.controller.d.ts.map