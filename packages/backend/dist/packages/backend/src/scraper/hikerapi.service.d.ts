import { ConfigService } from '@nestjs/config';
export declare class HikerApiService {
    private readonly config;
    private readonly logger;
    private readonly client;
    private requestCount;
    constructor(config: ConfigService);
    get apiKey(): string;
    get isConfigured(): boolean;
    get totalRequests(): number;
    resetRequestCount(): void;
    getUserProfile(username: string): Promise<HikerUserProfile | null>;
    getUserPosts(userId: string, amount?: number, endCursor?: string): Promise<{
        posts: HikerPost[];
        nextCursor?: string;
        hasMore: boolean;
    }>;
    getAllUserPosts(userId: string, maxPosts?: number): Promise<HikerPost[]>;
    getPostById(mediaId: string): Promise<HikerPost | null>;
    getPostComments(mediaId: string, endCursor?: string): Promise<{
        comments: HikerComment[];
        nextCursor?: string;
        hasMore: boolean;
    }>;
    getAllPostComments(mediaId: string, maxComments?: number): Promise<HikerComment[]>;
    getPostLikers(mediaId: string): Promise<{
        count: number;
        users: string[];
    }>;
    private request;
    private normalizePost;
}
export interface HikerUserProfile {
    pk: string;
    username: string;
    fullName: string;
    biography: string;
    followerCount: number;
    followingCount: number;
    mediaCount: number;
    isPrivate: boolean;
    profilePicUrl: string;
    isVerified: boolean;
}
export interface HikerPost {
    id: string;
    shortCode: string;
    type: 'image' | 'video';
    url: string;
    displayUrl: string;
    videoUrl?: string;
    caption: string;
    timestamp: Date;
    likesCount: number;
    commentsCount: number;
    viewsCount: number;
    username: string;
    carouselMedia?: Array<{
        type: 'image' | 'video';
        url: string;
        thumbnail?: string;
    }>;
}
export interface HikerComment {
    id: string;
    username: string;
    text: string;
    likes: number;
    timestamp: string;
    userId: string;
}
//# sourceMappingURL=hikerapi.service.d.ts.map