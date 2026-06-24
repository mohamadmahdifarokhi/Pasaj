"use strict";
var HikerApiService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.HikerApiService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const axios_1 = tslib_1.__importDefault(require("axios"));
let HikerApiService = HikerApiService_1 = class HikerApiService {
    config;
    logger = new common_1.Logger(HikerApiService_1.name);
    client;
    requestCount = 0;
    constructor(config) {
        this.config = config;
        this.client = axios_1.default.create({
            baseURL: 'https://api.hikerapi.com',
            timeout: 30000,
            headers: {
                'x-access-key': this.apiKey,
            },
        });
    }
    get apiKey() {
        return this.config.get('HIKERAPI_KEY') || '';
    }
    get isConfigured() {
        return !!this.apiKey;
    }
    get totalRequests() {
        return this.requestCount;
    }
    resetRequestCount() {
        this.requestCount = 0;
    }
    async getUserProfile(username) {
        try {
            const res = await this.request('/v1/user/by/username', { username });
            return {
                pk: res.pk || res.id,
                username: res.username,
                fullName: res.full_name || '',
                biography: res.biography || '',
                followerCount: res.follower_count || 0,
                followingCount: res.following_count || 0,
                mediaCount: res.media_count || 0,
                isPrivate: res.is_private || false,
                profilePicUrl: res.profile_pic_url_hd || res.profile_pic_url || '',
                isVerified: res.is_verified || false,
            };
        }
        catch (err) {
            this.logger.error(`Failed to get profile for @${username}: ${err.message}`);
            return null;
        }
    }
    async getUserPosts(userId, amount = 12, endCursor) {
        try {
            const params = { user_id: userId, amount: Math.min(amount, 50) };
            if (endCursor)
                params.end_cursor = endCursor;
            const res = await this.request('/v1/user/medias/chunk', params);
            const items = Array.isArray(res) ? res : (res?.items || res?.medias || []);
            const posts = items.map((item) => this.normalizePost(item));
            return {
                posts,
                nextCursor: res?.next_max_id || res?.end_cursor || undefined,
                hasMore: !!(res?.next_max_id || res?.end_cursor || res?.more_available),
            };
        }
        catch (err) {
            this.logger.error(`Failed to get posts for user ${userId}: ${err.message}`);
            return { posts: [], hasMore: false };
        }
    }
    async getAllUserPosts(userId, maxPosts = 20) {
        const allPosts = [];
        let cursor;
        let hasMore = true;
        while (hasMore && allPosts.length < maxPosts) {
            const remaining = maxPosts - allPosts.length;
            const { posts, nextCursor, hasMore: more } = await this.getUserPosts(userId, Math.min(remaining, 50), cursor);
            allPosts.push(...posts);
            cursor = nextCursor;
            hasMore = more && !!cursor;
            if (posts.length === 0)
                break;
        }
        return allPosts.slice(0, maxPosts);
    }
    async getPostById(mediaId) {
        try {
            const res = await this.request('/v1/media/by/id', { id: mediaId });
            return this.normalizePost(res);
        }
        catch (err) {
            this.logger.error(`Failed to get post ${mediaId}: ${err.message}`);
            return null;
        }
    }
    async getPostComments(mediaId, endCursor) {
        try {
            const params = { id: mediaId };
            if (endCursor)
                params.end_cursor = endCursor;
            const res = await this.request('/v1/media/comments', params);
            const items = Array.isArray(res) ? res : (res?.comments || res?.items || []);
            const comments = items.map((c) => ({
                id: c.pk || c.id || '',
                username: c.user?.username || c.owner?.username || 'unknown',
                text: c.text || '',
                likes: c.comment_like_count || c.likes || 0,
                timestamp: c.created_at_utc
                    ? new Date(c.created_at_utc * 1000).toISOString()
                    : c.created_at || new Date().toISOString(),
                userId: c.user?.pk || c.user?.id || '',
            }));
            return {
                comments,
                nextCursor: res?.next_min_id || res?.end_cursor || undefined,
                hasMore: !!(res?.next_min_id || res?.end_cursor || res?.has_more_comments),
            };
        }
        catch (err) {
            this.logger.error(`Failed to get comments for ${mediaId}: ${err.message}`);
            return { comments: [], hasMore: false };
        }
    }
    async getAllPostComments(mediaId, maxComments = 500) {
        const allComments = [];
        let cursor;
        let hasMore = true;
        while (hasMore && allComments.length < maxComments) {
            const { comments, nextCursor, hasMore: more } = await this.getPostComments(mediaId, cursor);
            allComments.push(...comments);
            cursor = nextCursor;
            hasMore = more && !!cursor;
            if (comments.length === 0)
                break;
        }
        return allComments.slice(0, maxComments);
    }
    async getPostLikers(mediaId) {
        try {
            const res = await this.request('/v1/media/likers', { id: mediaId });
            const users = Array.isArray(res) ? res : (res?.users || []);
            return {
                count: users.length,
                users: users.map((u) => u.username || u.user?.username || '').filter(Boolean),
            };
        }
        catch (err) {
            this.logger.error(`Failed to get likers for ${mediaId}: ${err.message}`);
            return { count: 0, users: [] };
        }
    }
    async request(endpoint, params = {}) {
        this.requestCount++;
        try {
            const res = await this.client.get(endpoint, { params });
            return res.data;
        }
        catch (err) {
            if (err.response?.status >= 500) {
                this.requestCount--;
            }
            throw err;
        }
    }
    normalizePost(item) {
        const mediaType = item.media_type || item.product_type;
        const isVideo = mediaType === 2 || mediaType === 'clips' || item.video_url;
        const carouselMedia = [];
        if (item.carousel_media || item.resources) {
            const resources = item.carousel_media || item.resources || [];
            for (const r of resources) {
                const rType = r.media_type === 2 || r.video_url ? 'video' : 'image';
                carouselMedia.push({
                    type: rType,
                    url: rType === 'video' ? (r.video_url || r.thumbnail_url) : (r.thumbnail_url || r.image_versions2?.candidates?.[0]?.url || ''),
                    thumbnail: r.thumbnail_url || r.image_versions2?.candidates?.[0]?.url || '',
                });
            }
        }
        return {
            id: String(item.pk || item.id || ''),
            shortCode: item.code || item.shortcode || '',
            type: isVideo ? 'video' : 'image',
            url: `https://www.instagram.com/p/${item.code || item.shortcode}/`,
            displayUrl: item.thumbnail_url || item.image_versions2?.candidates?.[0]?.url || '',
            videoUrl: item.video_url || undefined,
            caption: item.caption?.text || item.caption_text || '',
            timestamp: item.taken_at
                ? new Date(item.taken_at * 1000)
                : new Date(item.taken_at_timestamp || Date.now()),
            likesCount: item.like_count || item.likes || 0,
            commentsCount: item.comment_count || item.comments || 0,
            viewsCount: item.play_count || item.view_count || item.video_view_count || 0,
            username: item.user?.username || '',
            carouselMedia: carouselMedia.length > 0 ? carouselMedia : undefined,
        };
    }
};
exports.HikerApiService = HikerApiService;
exports.HikerApiService = HikerApiService = HikerApiService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], HikerApiService);
//# sourceMappingURL=hikerapi.service.js.map