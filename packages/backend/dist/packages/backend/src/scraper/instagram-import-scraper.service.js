"use strict";
var InstagramImportScraperService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InstagramImportScraperService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const axios_1 = tslib_1.__importDefault(require("axios"));
const cheerio = tslib_1.__importStar(require("cheerio"));
let InstagramImportScraperService = InstagramImportScraperService_1 = class InstagramImportScraperService {
    configService;
    logger = new common_1.Logger(InstagramImportScraperService_1.name);
    IG_APP_ID = '936619743392459';
    PAGE_SIZE = 50;
    REQUEST_TIMEOUT = 30000;
    USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
        '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    constructor(configService) {
        this.configService = configService;
    }
    async scrapeAccount(username, options) {
        this.logger.log(`Starting Instagram scrape for @${username} with options: ${JSON.stringify(options)}`);
        const result = {
            username,
            posts: [],
            reels: [],
            stories: [],
            totalFetched: 0,
            errors: [],
        };
        let userId = null;
        try {
            userId = await this.fetchUserId(username);
        }
        catch (error) {
            const msg = `Failed to fetch user ID for @${username}: ${this.getErrorMessage(error)}`;
            this.logger.error(msg);
            result.errors.push(msg);
            return result;
        }
        if (options.contentTypes.includes('posts')) {
            try {
                const posts = await this.fetchPosts(username, userId, options);
                result.posts = posts;
                result.totalFetched += posts.length;
                this.logger.log(`Fetched ${posts.length} posts for @${username}`);
            }
            catch (error) {
                const msg = `Failed to fetch posts for @${username}: ${this.getErrorMessage(error)}`;
                this.logger.error(msg);
                result.errors.push(msg);
            }
        }
        if (options.contentTypes.includes('reels')) {
            try {
                const reels = await this.fetchReels(username, userId, options);
                result.reels = reels;
                result.totalFetched += reels.length;
                this.logger.log(`Fetched ${reels.length} reels for @${username}`);
            }
            catch (error) {
                const msg = `Failed to fetch reels for @${username}: ${this.getErrorMessage(error)}`;
                this.logger.error(msg);
                result.errors.push(msg);
            }
        }
        if (options.contentTypes.includes('stories')) {
            try {
                const stories = await this.fetchStories(username, userId, options);
                result.stories = stories;
                result.totalFetched += stories.length;
                this.logger.log(`Fetched ${stories.length} stories for @${username}`);
            }
            catch (error) {
                const msg = `Failed to fetch stories for @${username}: ${this.getErrorMessage(error)}`;
                this.logger.warn(msg);
                result.errors.push(msg);
            }
        }
        this.logger.log(`Scrape complete for @${username}: ${result.totalFetched} items total`);
        return result;
    }
    async fetchPosts(username, userId, options) {
        const posts = [];
        let cursor = { hasNextPage: true, endCursor: null };
        const maxItems = options.maxItems ?? Infinity;
        while (cursor.hasNextPage && posts.length < maxItems) {
            const remaining = maxItems - posts.length;
            const pageSize = Math.min(this.PAGE_SIZE, remaining);
            const page = await this.fetchPostsPage(username, userId, cursor.endCursor, pageSize);
            for (const post of page.items) {
                if (options.dateRange) {
                    const postDate = new Date(post.timestamp);
                    if (postDate < options.dateRange.start) {
                        cursor.hasNextPage = false;
                        break;
                    }
                    if (postDate > options.dateRange.end) {
                        continue;
                    }
                }
                posts.push(post);
                if (posts.length >= maxItems) {
                    cursor.hasNextPage = false;
                    break;
                }
            }
            cursor = page.cursor;
            if (cursor.hasNextPage) {
                await this.sleep(500);
            }
        }
        return posts;
    }
    async fetchReels(username, userId, options) {
        const reels = [];
        let cursor = { hasNextPage: true, endCursor: null };
        const maxItems = options.maxItems ?? Infinity;
        while (cursor.hasNextPage && reels.length < maxItems) {
            const remaining = maxItems - reels.length;
            const pageSize = Math.min(this.PAGE_SIZE, remaining);
            const page = await this.fetchReelsPage(username, userId, cursor.endCursor, pageSize);
            for (const reel of page.items) {
                if (options.dateRange) {
                    const reelDate = new Date(reel.timestamp);
                    if (reelDate < options.dateRange.start) {
                        cursor.hasNextPage = false;
                        break;
                    }
                    if (reelDate > options.dateRange.end) {
                        continue;
                    }
                }
                reels.push(reel);
                if (reels.length >= maxItems) {
                    cursor.hasNextPage = false;
                    break;
                }
            }
            cursor = page.cursor;
            if (cursor.hasNextPage) {
                await this.sleep(500);
            }
        }
        return reels;
    }
    async fetchStories(username, userId, options) {
        const sessionCookies = this.configService.get('INSTAGRAM_SESSION_COOKIES');
        const apiToken = this.configService.get('INSTAGRAM_API_TOKEN');
        if (apiToken) {
            return this.fetchStoriesViaGraphApi(userId, apiToken);
        }
        if (sessionCookies) {
            return this.fetchStoriesViaSession(userId, sessionCookies);
        }
        this.logger.warn(`Story scraping requires INSTAGRAM_SESSION_COOKIES or INSTAGRAM_API_TOKEN. ` +
            `Skipping stories for @${username}.`);
        return [];
    }
    async fetchUserId(username) {
        try {
            const response = await axios_1.default.get(`https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`, {
                headers: this.buildHeaders(),
                timeout: this.REQUEST_TIMEOUT,
            });
            const userId = response.data?.data?.user?.id;
            if (userId) {
                this.logger.debug(`Fetched user ID for @${username}: ${userId}`);
                return String(userId);
            }
            throw new Error('User ID not found in response');
        }
        catch (error) {
            this.logger.warn(`Failed to fetch user ID via web API for @${username}, trying web scraping: ${this.getErrorMessage(error)}`);
            return this.fetchUserIdViaWebScraping(username);
        }
    }
    extractMediaFromNode(node) {
        const mediaType = this.detectMediaType(node);
        const mediaUrls = [];
        const thumbnailUrls = [];
        if (mediaType === 'carousel') {
            const edges = node.edge_sidecar_to_children?.edges ?? [];
            for (const edge of edges) {
                const childNode = edge.node;
                const url = this.extractMediaUrl(childNode);
                if (url)
                    mediaUrls.push(url);
                const thumb = this.extractThumbnailUrl(childNode);
                if (thumb)
                    thumbnailUrls.push(thumb);
            }
        }
        else {
            const url = this.extractMediaUrl(node);
            if (url)
                mediaUrls.push(url);
            const thumb = this.extractThumbnailUrl(node);
            if (thumb)
                thumbnailUrls.push(thumb);
        }
        const caption = this.extractCaption(node);
        const hashtags = this.extractHashtags(caption);
        const timestamp = Number(node.taken_at_timestamp ?? node.taken_at ?? 0);
        return {
            sourceId: String(node.id ?? node.pk ?? ''),
            sourceUrl: `https://www.instagram.com/p/${node.shortcode ?? ''}/`,
            mediaType,
            mediaUrls,
            thumbnailUrls,
            caption,
            hashtags,
            timestamp: timestamp ? new Date(timestamp * 1000) : new Date(),
            dimensions: this.extractDimensions(node),
            duration: this.extractDuration(node),
            isVideo: mediaType === 'video' || mediaType === 'reel',
        };
    }
    async fetchAccountInfo(username) {
        this.logger.log(`Fetching account info for @${username}`);
        try {
            const response = await axios_1.default.get(`https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`, {
                headers: this.buildHeaders(),
                timeout: this.REQUEST_TIMEOUT,
            });
            const user = response.data?.data?.user;
            if (!user) {
                throw this.createScrapingError('not_found', `Account @${username} not found`);
            }
            if (user.is_private) {
                throw this.createScrapingError('private_account', `Account @${username} is private and cannot be scraped without authentication`);
            }
            return {
                userId: String(user.id),
                username: String(user.username),
                fullName: String(user.full_name ?? ''),
                biography: String(user.biography ?? ''),
                profilePicUrl: String(user.profile_pic_url_hd ?? user.profile_pic_url ?? ''),
                postCount: Number(user.edge_owner_to_timeline_media?.count ?? 0),
                followerCount: Number(user.edge_followed_by?.count ?? 0),
                followingCount: Number(user.edge_follow?.count ?? 0),
                isPrivate: Boolean(user.is_private),
                isVerified: Boolean(user.is_verified),
                externalUrl: user.external_url ? String(user.external_url) : undefined,
            };
        }
        catch (error) {
            if (error.type) {
                throw error;
            }
            return this.fetchAccountInfoViaWebScraping(username);
        }
    }
    classifyError(error) {
        if (error.type) {
            return error;
        }
        const axiosError = error;
        if (axiosError.response?.status) {
            const status = axiosError.response.status;
            if (status === 429) {
                return this.createScrapingError('rate_limited', 'Instagram rate limit reached', status);
            }
            if (status === 401 || status === 403) {
                return this.createScrapingError('auth_required', 'Authentication required', status);
            }
            if (status === 404) {
                return this.createScrapingError('not_found', 'Resource not found', status);
            }
        }
        if (axiosError.code === 'ECONNREFUSED' || axiosError.code === 'ENOTFOUND' || axiosError.code === 'ETIMEDOUT') {
            return this.createScrapingError('network_error', `Network error: ${axiosError.code}`);
        }
        return this.createScrapingError('unknown', this.getErrorMessage(error));
    }
    async fetchPostsPage(username, userId, afterCursor, pageSize) {
        try {
            return await this.fetchPostsPageViaGraphQL(userId, afterCursor, pageSize);
        }
        catch (error) {
            this.logger.warn(`GraphQL posts fetch failed for @${username}, trying web scraping: ${this.getErrorMessage(error)}`);
            if (!afterCursor) {
                return this.fetchPostsPageViaWebScraping(username);
            }
            throw error;
        }
    }
    async fetchPostsPageViaGraphQL(userId, afterCursor, pageSize) {
        const variables = JSON.stringify({
            id: userId,
            first: pageSize,
            after: afterCursor,
        });
        const response = await axios_1.default.get(`https://www.instagram.com/graphql/query/`, {
            params: {
                query_hash: 'e769aa130647d2354c40ea6a439bfc08',
                variables,
            },
            headers: this.buildHeaders(),
            timeout: this.REQUEST_TIMEOUT,
        });
        const media = response.data?.data?.user?.edge_owner_to_timeline_media;
        if (!media) {
            throw new Error('No media data in GraphQL response');
        }
        const pageInfo = media.page_info;
        const edges = media.edges ?? [];
        const items = edges.map((edge) => {
            const scraped = this.extractMediaFromNode(edge.node);
            return {
                ...scraped,
                type: 'post',
                likeCount: Number(edge.node.edge_media_preview_like?.count ?? 0),
                commentCount: Number(edge.node.edge_media_to_comment?.count ?? 0),
            };
        });
        return {
            items,
            cursor: {
                hasNextPage: Boolean(pageInfo?.has_next_page),
                endCursor: pageInfo?.end_cursor ?? null,
            },
        };
    }
    async fetchPostsPageViaWebScraping(username) {
        const response = await axios_1.default.get(`https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`, {
            headers: this.buildHeaders(),
            timeout: this.REQUEST_TIMEOUT,
        });
        const user = response.data?.data?.user;
        const media = user?.edge_owner_to_timeline_media;
        const edges = media?.edges ?? [];
        const items = edges.map((edge) => {
            const scraped = this.extractMediaFromNode(edge.node);
            return {
                ...scraped,
                type: 'post',
                likeCount: Number(edge.node.edge_media_preview_like?.count ?? 0),
                commentCount: Number(edge.node.edge_media_to_comment?.count ?? 0),
            };
        });
        return {
            items,
            cursor: {
                hasNextPage: Boolean(media?.page_info?.has_next_page),
                endCursor: media?.page_info?.end_cursor ?? null,
            },
        };
    }
    async fetchReelsPage(username, userId, afterCursor, pageSize) {
        try {
            const variables = JSON.stringify({
                id: userId,
                first: pageSize,
                after: afterCursor,
            });
            const response = await axios_1.default.get(`https://www.instagram.com/graphql/query/`, {
                params: {
                    query_hash: 'b1245d9d251dff47d91080fbdd6b274a',
                    variables,
                },
                headers: this.buildHeaders(),
                timeout: this.REQUEST_TIMEOUT,
            });
            const reelsData = response.data?.data?.user?.edge_felix_video_timeline;
            if (!reelsData) {
                throw new Error('No reels data in GraphQL response');
            }
            const pageInfo = reelsData.page_info;
            const edges = reelsData.edges ?? [];
            const items = edges.map((edge) => {
                const scraped = this.extractMediaFromNode(edge.node);
                return {
                    ...scraped,
                    type: 'reel',
                    playCount: Number(edge.node.video_view_count ?? 0),
                    likeCount: Number(edge.node.edge_media_preview_like?.count ?? 0),
                };
            });
            return {
                items,
                cursor: {
                    hasNextPage: Boolean(pageInfo?.has_next_page),
                    endCursor: pageInfo?.end_cursor ?? null,
                },
            };
        }
        catch (error) {
            this.logger.warn(`Reels GraphQL fetch failed for @${username}: ${this.getErrorMessage(error)}`);
            if (!afterCursor) {
                return this.fetchReelsPageViaWebScraping(username);
            }
            return { items: [], cursor: { hasNextPage: false, endCursor: null } };
        }
    }
    async fetchReelsPageViaWebScraping(username) {
        try {
            const response = await axios_1.default.get(`https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`, {
                headers: this.buildHeaders(),
                timeout: this.REQUEST_TIMEOUT,
            });
            const user = response.data?.data?.user;
            const reelsData = user?.edge_felix_video_timeline;
            const edges = reelsData?.edges ?? [];
            const items = edges.map((edge) => {
                const scraped = this.extractMediaFromNode(edge.node);
                return {
                    ...scraped,
                    type: 'reel',
                    playCount: Number(edge.node.video_view_count ?? 0),
                    likeCount: Number(edge.node.edge_media_preview_like?.count ?? 0),
                };
            });
            return {
                items,
                cursor: {
                    hasNextPage: Boolean(reelsData?.page_info?.has_next_page),
                    endCursor: reelsData?.page_info?.end_cursor ?? null,
                },
            };
        }
        catch (error) {
            this.logger.warn(`Reels web scraping fallback failed for @${username}: ${this.getErrorMessage(error)}`);
            return { items: [], cursor: { hasNextPage: false, endCursor: null } };
        }
    }
    async fetchStoriesViaGraphApi(userId, apiToken) {
        try {
            const response = await axios_1.default.get(`https://graph.instagram.com/${userId}/stories`, {
                params: {
                    access_token: apiToken,
                    fields: 'id,media_type,media_url,thumbnail_url,timestamp,caption',
                },
                timeout: this.REQUEST_TIMEOUT,
            });
            const stories = (response.data?.data ?? []).map((item) => ({
                sourceId: String(item.id ?? ''),
                sourceUrl: String(item.media_url ?? ''),
                mediaType: String(item.media_type ?? 'IMAGE').toLowerCase() === 'video' ? 'video' : 'image',
                mediaUrls: [String(item.media_url ?? '')].filter(Boolean),
                thumbnailUrls: item.thumbnail_url ? [String(item.thumbnail_url)] : [],
                caption: String(item.caption ?? ''),
                hashtags: this.extractHashtags(String(item.caption ?? '')),
                timestamp: item.timestamp ? new Date(String(item.timestamp)) : new Date(),
                isVideo: String(item.media_type ?? '').toUpperCase() === 'VIDEO',
                type: 'story',
                expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            }));
            return stories;
        }
        catch (error) {
            this.logger.error(`Failed to fetch stories via Graph API: ${this.getErrorMessage(error)}`);
            return [];
        }
    }
    async fetchStoriesViaSession(userId, sessionCookies) {
        try {
            const response = await axios_1.default.get(`https://www.instagram.com/api/v1/feed/reels_media/?reel_ids=${userId}`, {
                headers: {
                    ...this.buildHeaders(),
                    Cookie: sessionCookies,
                },
                timeout: this.REQUEST_TIMEOUT,
            });
            const reels = response.data?.reels ?? {};
            const userReel = reels[userId];
            const items = userReel?.items ?? [];
            const stories = items.map((item) => {
                const isVideo = item.media_type === 2;
                const mediaUrl = isVideo
                    ? item.video_versions?.[0]?.url ?? ''
                    : item.image_versions2?.candidates?.[0]?.url ?? '';
                return {
                    sourceId: String(item.id ?? item.pk ?? ''),
                    sourceUrl: mediaUrl,
                    mediaType: isVideo ? 'video' : 'image',
                    mediaUrls: [mediaUrl].filter(Boolean),
                    thumbnailUrls: [],
                    caption: String(item.caption?.text ?? ''),
                    hashtags: this.extractHashtags(String(item.caption?.text ?? '')),
                    timestamp: item.taken_at ? new Date(Number(item.taken_at) * 1000) : new Date(),
                    isVideo,
                    type: 'story',
                    expiresAt: item.expiring_at
                        ? new Date(Number(item.expiring_at) * 1000)
                        : new Date(Date.now() + 24 * 60 * 60 * 1000),
                };
            });
            return stories;
        }
        catch (error) {
            this.logger.error(`Failed to fetch stories via session: ${this.getErrorMessage(error)}`);
            return [];
        }
    }
    async fetchAccountInfoViaWebScraping(username) {
        try {
            const response = await axios_1.default.get(`https://www.instagram.com/${encodeURIComponent(username)}/`, {
                headers: {
                    'User-Agent': this.USER_AGENT,
                    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                    'Accept-Language': 'en-US,en;q=0.5',
                },
                timeout: this.REQUEST_TIMEOUT,
            });
            const $ = cheerio.load(response.data);
            const scripts = $('script').toArray();
            for (const script of scripts) {
                const content = $(script).html() ?? '';
                const sharedDataMatch = content.match(/window\._sharedData\s*=\s*({.+?});/);
                if (sharedDataMatch?.[1]) {
                    try {
                        const data = JSON.parse(sharedDataMatch[1]);
                        const user = data?.entry_data?.ProfilePage?.[0]?.graphql?.user;
                        if (user) {
                            return {
                                userId: String(user.id),
                                username: String(user.username),
                                fullName: String(user.full_name ?? ''),
                                biography: String(user.biography ?? ''),
                                profilePicUrl: String(user.profile_pic_url_hd ?? ''),
                                postCount: Number(user.edge_owner_to_timeline_media?.count ?? 0),
                                followerCount: Number(user.edge_followed_by?.count ?? 0),
                                followingCount: Number(user.edge_follow?.count ?? 0),
                                isPrivate: Boolean(user.is_private),
                                isVerified: Boolean(user.is_verified),
                                externalUrl: user.external_url ? String(user.external_url) : undefined,
                            };
                        }
                    }
                    catch {
                    }
                }
                const additionalDataMatch = content.match(/"user":\{(.+?)\},"edge_/);
                if (additionalDataMatch) {
                    try {
                        const userJson = `{"user":{${additionalDataMatch[1]}}`;
                        const parsed = JSON.parse(userJson + '}');
                        const user = parsed.user;
                        if (user?.id) {
                            return {
                                userId: String(user.id),
                                username: String(user.username ?? username),
                                fullName: String(user.full_name ?? ''),
                                biography: String(user.biography ?? ''),
                                profilePicUrl: String(user.profile_pic_url_hd ?? user.profile_pic_url ?? ''),
                                postCount: 0,
                                followerCount: 0,
                                followingCount: 0,
                                isPrivate: Boolean(user.is_private),
                                isVerified: Boolean(user.is_verified),
                                externalUrl: user.external_url ? String(user.external_url) : undefined,
                            };
                        }
                    }
                    catch {
                    }
                }
            }
            throw this.createScrapingError('parse_error', `Could not extract account info for @${username} via web scraping`);
        }
        catch (error) {
            if (error.type) {
                throw error;
            }
            throw this.createScrapingError('network_error', `Failed to fetch account info for @${username}: ${this.getErrorMessage(error)}`);
        }
    }
    createScrapingError(type, message, statusCode) {
        const retryable = type === 'rate_limited' || type === 'network_error';
        return { type, message, statusCode, retryable };
    }
    async fetchUserIdViaWebScraping(username) {
        const response = await axios_1.default.get(`https://www.instagram.com/${encodeURIComponent(username)}/`, {
            headers: {
                'User-Agent': this.USER_AGENT,
                Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5',
            },
            timeout: this.REQUEST_TIMEOUT,
        });
        const $ = cheerio.load(response.data);
        const scripts = $('script').toArray();
        for (const script of scripts) {
            const content = $(script).html() ?? '';
            const match = content.match(/"owner":\{"id":"(\d+)"/);
            if (match?.[1]) {
                return match[1];
            }
            const match2 = content.match(/"profilePage_(\d+)"/);
            if (match2?.[1]) {
                return match2[1];
            }
        }
        throw new Error(`Could not extract user ID for @${username} via web scraping`);
    }
    detectMediaType(node) {
        const typename = String(node.__typename ?? '');
        const mediaType = Number(node.media_type ?? 0);
        if (typename === 'GraphSidecar' || mediaType === 8)
            return 'carousel';
        if (typename === 'GraphVideo' || mediaType === 2)
            return 'video';
        if (typename === 'GraphImage' || mediaType === 1)
            return 'image';
        if (node.is_video === true || node.video_url)
            return 'video';
        if (node.edge_sidecar_to_children)
            return 'carousel';
        return 'image';
    }
    extractMediaUrl(node) {
        if (node.video_url)
            return String(node.video_url);
        const videoVersions = node.video_versions;
        if (videoVersions?.length)
            return videoVersions[0].url;
        if (node.display_url)
            return String(node.display_url);
        const imageVersions = node.image_versions2;
        if (imageVersions?.candidates?.length)
            return imageVersions.candidates[0].url;
        return null;
    }
    extractThumbnailUrl(node) {
        if (node.thumbnail_src)
            return String(node.thumbnail_src);
        if (node.display_url)
            return String(node.display_url);
        const imageVersions = node.image_versions2;
        if (imageVersions?.candidates?.length)
            return imageVersions.candidates[0].url;
        return null;
    }
    extractCaption(node) {
        const captionEdges = node.edge_media_to_caption?.edges;
        if (captionEdges?.length)
            return captionEdges[0].node.text;
        const caption = node.caption;
        if (typeof caption === 'string')
            return caption;
        if (caption?.text)
            return caption.text;
        return '';
    }
    extractHashtags(caption) {
        if (!caption)
            return [];
        const matches = caption.match(/#[\w\u0600-\u06FF]+/g) ?? [];
        return matches.map((tag) => tag.slice(1));
    }
    extractDimensions(node) {
        const dims = node.dimensions;
        if (dims?.width && dims?.height) {
            return { width: dims.width, height: dims.height };
        }
        return undefined;
    }
    extractDuration(node) {
        if (node.video_duration)
            return Number(node.video_duration);
        return undefined;
    }
    buildHeaders() {
        return {
            'User-Agent': this.USER_AGENT,
            'X-IG-App-ID': this.IG_APP_ID,
            Accept: '*/*',
            'Accept-Language': 'en-US,en;q=0.5',
            'Accept-Encoding': 'gzip, deflate, br',
            Connection: 'keep-alive',
            'Sec-Fetch-Dest': 'empty',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Site': 'same-origin',
        };
    }
    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
    getErrorMessage(error) {
        if (error instanceof Error)
            return error.message;
        return String(error);
    }
};
exports.InstagramImportScraperService = InstagramImportScraperService;
exports.InstagramImportScraperService = InstagramImportScraperService = InstagramImportScraperService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], InstagramImportScraperService);
//# sourceMappingURL=instagram-import-scraper.service.js.map