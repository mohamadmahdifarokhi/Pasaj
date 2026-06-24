import { ConfigService } from '@nestjs/config';
export declare class ApifyInstagramService {
    private readonly config;
    private readonly logger;
    private readonly baseUrl;
    constructor(config: ConfigService);
    get token(): string;
    get isConfigured(): boolean;
    fetchUserPosts(instagramUsername: string, maxPosts?: number): Promise<InstagramPost[]>;
    private pollRunUntilFinished;
    private normalizePost;
    private sleep;
}
export interface InstagramPost {
    instagramId: string;
    shortCode: string;
    type: 'image' | 'video';
    url: string;
    displayUrl: string;
    videoUrl?: string;
    caption: string;
    timestamp: Date;
    likesCount: number;
    commentsCount: number;
    username: string;
    sidecarImages: string[];
}
//# sourceMappingURL=apify-instagram.service.d.ts.map