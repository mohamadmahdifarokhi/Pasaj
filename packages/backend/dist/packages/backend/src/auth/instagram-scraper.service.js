"use strict";
var InstagramScraperService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InstagramScraperService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const axios_1 = tslib_1.__importDefault(require("axios"));
const cheerio = tslib_1.__importStar(require("cheerio"));
let InstagramScraperService = InstagramScraperService_1 = class InstagramScraperService {
    logger = new common_1.Logger(InstagramScraperService_1.name);
    VERIFICATION_TIMEOUT = 120000;
    USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    async validateStoryVerification(username, code) {
        this.logger.log(`Validating story verification for @${username} with code ${code}`);
        try {
            const startTime = Date.now();
            const stories = await this.fetchUserStories(username);
            for (const story of stories) {
                if (this.containsVerificationCode(story.text, code)) {
                    const elapsedTime = Date.now() - startTime;
                    this.logger.log(`Verification code found in story for @${username} (${elapsedTime}ms)`);
                    return true;
                }
            }
            this.logger.log(`Verification code not found in stories for @${username}`);
            return false;
        }
        catch (error) {
            this.logger.error(`Error validating story verification for @${username}: ${error.message}`, error.stack);
            return false;
        }
    }
    async validatePostVerification(username, code) {
        this.logger.log(`Validating post verification for @${username} with code ${code}`);
        try {
            const startTime = Date.now();
            const posts = await this.fetchRecentPosts(username);
            for (const post of posts) {
                if (this.containsVerificationCode(post.caption, code)) {
                    const elapsedTime = Date.now() - startTime;
                    this.logger.log(`Verification code found in post for @${username} (${elapsedTime}ms)`);
                    return true;
                }
            }
            this.logger.log(`Verification code not found in posts for @${username}`);
            return false;
        }
        catch (error) {
            this.logger.error(`Error validating post verification for @${username}: ${error.message}`, error.stack);
            return false;
        }
    }
    async validateBioVerification(username, verificationUrl) {
        this.logger.log(`Validating bio verification for @${username} with URL ${verificationUrl}`);
        try {
            const startTime = Date.now();
            const bio = await this.fetchUserBio(username);
            const found = bio.includes(verificationUrl);
            const elapsedTime = Date.now() - startTime;
            if (found) {
                this.logger.log(`Verification URL found in bio for @${username} (${elapsedTime}ms)`);
            }
            else {
                this.logger.log(`Verification URL not found in bio for @${username}`);
            }
            return found;
        }
        catch (error) {
            this.logger.error(`Error validating bio verification for @${username}: ${error.message}`, error.stack);
            return false;
        }
    }
    async fetchUserStories(username) {
        this.logger.debug(`Fetching stories for @${username}`);
        const instagramApiToken = process.env.INSTAGRAM_API_TOKEN;
        if (instagramApiToken) {
            try {
                const response = await axios_1.default.get(`https://graph.instagram.com/me/stories`, {
                    params: {
                        access_token: instagramApiToken,
                        fields: 'id,media_type,media_url,caption',
                    },
                    timeout: this.VERIFICATION_TIMEOUT,
                });
                return response.data.data.map((story) => ({
                    text: story.caption || '',
                }));
            }
            catch (error) {
                this.logger.warn(`Failed to fetch stories via Instagram API: ${error.message}`);
            }
        }
        this.logger.warn(`Story verification not fully implemented - requires Instagram API access`);
        return [];
    }
    async fetchRecentPosts(username, limit = 12) {
        this.logger.debug(`Fetching recent posts for @${username}`);
        try {
            const response = await axios_1.default.get(`https://www.instagram.com/${username}/`, {
                headers: {
                    'User-Agent': this.USER_AGENT,
                    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                    'Accept-Language': 'en-US,en;q=0.5',
                    'Accept-Encoding': 'gzip, deflate, br',
                    Connection: 'keep-alive',
                    'Upgrade-Insecure-Requests': '1',
                },
                timeout: this.VERIFICATION_TIMEOUT,
            });
            const $ = cheerio.load(response.data);
            const scriptTags = $('script[type="application/ld+json"]');
            const posts = [];
            scriptTags.each((_, element) => {
                try {
                    const jsonData = JSON.parse($(element).html() || '{}');
                    if (jsonData['@type'] === 'ProfilePage' && jsonData.mainEntity) {
                        const mainEntity = jsonData.mainEntity;
                        if (mainEntity.interactionStatistic) {
                        }
                    }
                }
                catch (parseError) {
                }
            });
            const sharedDataScript = $('script')
                .toArray()
                .find((el) => {
                const html = $(el).html() || '';
                return html.includes('window._sharedData');
            });
            if (sharedDataScript) {
                try {
                    const scriptContent = $(sharedDataScript).html() || '';
                    const jsonMatch = scriptContent.match(/window\._sharedData = ({.*?});/);
                    if (jsonMatch && jsonMatch[1]) {
                        const sharedData = JSON.parse(jsonMatch[1]);
                        const entryData = sharedData?.entry_data?.ProfilePage?.[0];
                        const userPosts = entryData?.graphql?.user?.edge_owner_to_timeline_media?.edges || [];
                        for (const edge of userPosts.slice(0, limit)) {
                            const node = edge.node;
                            const caption = node?.edge_media_to_caption?.edges?.[0]?.node?.text || '';
                            posts.push({ caption });
                        }
                    }
                }
                catch (parseError) {
                    this.logger.warn(`Failed to parse shared data for @${username}: ${parseError.message}`);
                }
            }
            this.logger.debug(`Fetched ${posts.length} posts for @${username}`);
            return posts;
        }
        catch (error) {
            this.logger.error(`Error fetching posts for @${username}: ${error.message}`, error.stack);
            return this.fetchPostsViaPublicApi(username, limit);
        }
    }
    async fetchPostsViaPublicApi(username, limit = 12) {
        try {
            const response = await axios_1.default.get(`https://www.instagram.com/api/v1/users/web_profile_info/?username=${username}`, {
                headers: {
                    'User-Agent': this.USER_AGENT,
                    'X-IG-App-ID': '936619743392459',
                    Accept: '*/*',
                    'Accept-Language': 'en-US,en;q=0.5',
                },
                timeout: this.VERIFICATION_TIMEOUT,
            });
            const userData = response.data?.data?.user;
            const edges = userData?.edge_owner_to_timeline_media?.edges || [];
            const posts = edges.slice(0, limit).map((edge) => ({
                caption: edge.node?.edge_media_to_caption?.edges?.[0]?.node?.text || '',
            }));
            this.logger.debug(`Fetched ${posts.length} posts via public API for @${username}`);
            return posts;
        }
        catch (error) {
            this.logger.warn(`Failed to fetch posts via public API for @${username}: ${error.message}`);
            return [];
        }
    }
    async fetchUserBio(username) {
        this.logger.debug(`Fetching bio for @${username}`);
        try {
            const response = await axios_1.default.get(`https://www.instagram.com/api/v1/users/web_profile_info/?username=${username}`, {
                headers: {
                    'User-Agent': this.USER_AGENT,
                    'X-IG-App-ID': '936619743392459',
                    Accept: '*/*',
                    'Accept-Language': 'en-US,en;q=0.5',
                },
                timeout: this.VERIFICATION_TIMEOUT,
            });
            const bio = response.data?.data?.user?.biography || '';
            this.logger.debug(`Fetched bio for @${username}: ${bio.substring(0, 50)}...`);
            return bio;
        }
        catch (error) {
            this.logger.warn(`Failed to fetch bio via public API for @${username}: ${error.message}`);
            return this.fetchUserBioViaWebScraping(username);
        }
    }
    async fetchUserBioViaWebScraping(username) {
        try {
            const response = await axios_1.default.get(`https://www.instagram.com/${username}/`, {
                headers: {
                    'User-Agent': this.USER_AGENT,
                    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                    'Accept-Language': 'en-US,en;q=0.5',
                },
                timeout: this.VERIFICATION_TIMEOUT,
            });
            const $ = cheerio.load(response.data);
            const descriptionMeta = $('meta[property="og:description"]').attr('content');
            if (descriptionMeta) {
                const parts = descriptionMeta.split(' - ');
                if (parts.length > 1 && parts[1]) {
                    return parts[1].replace(/See Instagram photos.*$/, '').trim();
                }
            }
            const sharedDataScript = $('script')
                .toArray()
                .find((el) => {
                const html = $(el).html() || '';
                return html.includes('window._sharedData');
            });
            if (sharedDataScript) {
                const scriptContent = $(sharedDataScript).html() || '';
                const jsonMatch = scriptContent.match(/window\._sharedData = ({.*?});/);
                if (jsonMatch && jsonMatch[1]) {
                    const sharedData = JSON.parse(jsonMatch[1]);
                    const bio = sharedData?.entry_data?.ProfilePage?.[0]?.graphql?.user?.biography || '';
                    return bio;
                }
            }
            return '';
        }
        catch (error) {
            this.logger.error(`Error fetching bio via web scraping for @${username}: ${error.message}`, error.stack);
            return '';
        }
    }
    containsVerificationCode(text, code) {
        if (!text || !code) {
            return false;
        }
        const normalizedText = text.toUpperCase().replace(/\s+/g, '');
        const normalizedCode = code.toUpperCase().replace(/\s+/g, '');
        return normalizedText.includes(normalizedCode);
    }
};
exports.InstagramScraperService = InstagramScraperService;
exports.InstagramScraperService = InstagramScraperService = InstagramScraperService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)()
], InstagramScraperService);
//# sourceMappingURL=instagram-scraper.service.js.map