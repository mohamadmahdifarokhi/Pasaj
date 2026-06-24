"use strict";
var ApifyInstagramService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApifyInstagramService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const axios_1 = tslib_1.__importDefault(require("axios"));
let ApifyInstagramService = ApifyInstagramService_1 = class ApifyInstagramService {
    config;
    logger = new common_1.Logger(ApifyInstagramService_1.name);
    baseUrl = 'https://api.apify.com/v2';
    constructor(config) {
        this.config = config;
    }
    get token() {
        return this.config.get('APIFY_TOKEN') || '';
    }
    get isConfigured() {
        return !!this.token;
    }
    async fetchUserPosts(instagramUsername, maxPosts = 20) {
        if (!this.isConfigured) {
            this.logger.warn('APIFY_TOKEN not set — cannot fetch Instagram posts');
            return [];
        }
        this.logger.log(`Fetching ${maxPosts} posts for @${instagramUsername} via Apify`);
        try {
            const runRes = await axios_1.default.post(`${this.baseUrl}/acts/apify~instagram-scraper/runs`, {
                directUrls: [`https://www.instagram.com/${instagramUsername}/`],
                resultsType: 'posts',
                resultsLimit: maxPosts,
                addParentData: false,
            }, {
                params: { token: this.token },
                timeout: 10000,
            });
            const runId = runRes.data?.data?.id;
            if (!runId)
                throw new Error('No run ID returned from Apify');
            this.logger.log(`Apify run started: ${runId}`);
            const result = await this.pollRunUntilFinished(runId, 180);
            if (!result)
                return [];
            const dataRes = await axios_1.default.get(`${this.baseUrl}/datasets/${result.defaultDatasetId}/items`, {
                params: { token: this.token, limit: maxPosts },
                timeout: 15000,
            });
            const items = dataRes.data || [];
            this.logger.log(`Apify returned ${items.length} posts for @${instagramUsername}`);
            return items.map(item => this.normalizePost(item, instagramUsername));
        }
        catch (err) {
            this.logger.error(`Apify fetch failed for @${instagramUsername}: ${err.message}`);
            return [];
        }
    }
    async pollRunUntilFinished(runId, timeoutSeconds) {
        const deadline = Date.now() + timeoutSeconds * 1000;
        while (Date.now() < deadline) {
            await this.sleep(5000);
            try {
                const res = await axios_1.default.get(`${this.baseUrl}/actor-runs/${runId}`, {
                    params: { token: this.token },
                    timeout: 5000,
                });
                const status = res.data?.data?.status;
                if (status === 'SUCCEEDED')
                    return res.data.data;
                if (status === 'FAILED' || status === 'ABORTED') {
                    this.logger.error(`Apify run ${runId} ${status}`);
                    return null;
                }
                this.logger.debug(`Apify run ${runId}: ${status}`);
            }
            catch { }
        }
        this.logger.error(`Apify run ${runId} timed out`);
        return null;
    }
    normalizePost(item, username) {
        return {
            instagramId: item.id || item.shortCode,
            shortCode: item.shortCode,
            type: item.type === 'Video' ? 'video' : 'image',
            url: item.url || `https://www.instagram.com/p/${item.shortCode}/`,
            displayUrl: item.displayUrl || item.thumbnailUrl || '',
            videoUrl: item.videoUrl,
            caption: item.caption || '',
            timestamp: item.timestamp ? new Date(item.timestamp) : new Date(),
            likesCount: item.likesCount || 0,
            commentsCount: item.commentsCount || 0,
            username,
            sidecarImages: item.images?.map((img) => img.src || img.displayUrl) || [],
        };
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
};
exports.ApifyInstagramService = ApifyInstagramService;
exports.ApifyInstagramService = ApifyInstagramService = ApifyInstagramService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], ApifyInstagramService);
//# sourceMappingURL=apify-instagram.service.js.map