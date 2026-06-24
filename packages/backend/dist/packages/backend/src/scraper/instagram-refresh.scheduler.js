"use strict";
var InstagramRefreshScheduler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InstagramRefreshScheduler = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const content_schema_1 = require("../schemas/content.schema");
const apify_instagram_service_1 = require("./apify-instagram.service");
const safe_require_1 = require("../utils/safe-require");
let InstagramRefreshScheduler = InstagramRefreshScheduler_1 = class InstagramRefreshScheduler {
    contentModel;
    apify;
    config;
    logger = new common_1.Logger(InstagramRefreshScheduler_1.name);
    constructor(contentModel, apify, config) {
        this.contentModel = contentModel;
        this.apify = apify;
        this.config = config;
    }
    async refreshInstagramUrls() {
        if (!this.apify.isConfigured)
            return;
        this.logger.log('Starting Instagram URL refresh...');
        try {
            const col = this.contentModel.collection;
            const usernames = await col.distinct('sourceMetadata.instagramId', {
                source: 'instagram',
                status: 'ready',
            });
            if (!usernames.length)
                return;
            const contentDocs = await col.find({ source: 'instagram', status: 'ready' }, { projection: { 'sourceMetadata.instagramId': 1, userId: 1 } }).toArray();
            const userMap = new Map();
            for (const doc of contentDocs) {
                const uid = doc.userId?.toString();
                if (!uid)
                    continue;
                if (!userMap.has(uid))
                    userMap.set(uid, []);
                userMap.get(uid).push(doc.sourceMetadata?.instagramId);
            }
            for (const [userId, instagramIds] of userMap.entries()) {
                const userDoc = await this.contentModel.db.collection('users').findOne({ _id: new mongoose_2.Types.ObjectId(userId) }, { projection: { 'instagram.username': 1 } });
                const igUsername = userDoc?.instagram?.username;
                if (!igUsername)
                    continue;
                const posts = await this.apify.fetchUserPosts(igUsername, Math.min(instagramIds.length, 20));
                let refreshed = 0;
                for (const post of posts) {
                    if (!post.displayUrl)
                        continue;
                    const result = await col.updateOne({ 'sourceMetadata.instagramId': post.instagramId }, { $set: { 'media.thumbnail': post.displayUrl, 'media.original.url': post.displayUrl, 'media.original.cdnUrl': post.displayUrl, updatedAt: new Date() } });
                    if (result.matchedCount > 0)
                        refreshed++;
                }
                this.logger.log(`Refreshed ${refreshed} URLs for @${igUsername}`);
            }
        }
        catch (err) {
            this.logger.error(`URL refresh failed: ${err.message}`);
        }
    }
};
exports.InstagramRefreshScheduler = InstagramRefreshScheduler;
tslib_1.__decorate([
    (0, safe_require_1.Cron)('0 */2 * * *'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], InstagramRefreshScheduler.prototype, "refreshInstagramUrls", null);
exports.InstagramRefreshScheduler = InstagramRefreshScheduler = InstagramRefreshScheduler_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        apify_instagram_service_1.ApifyInstagramService,
        config_1.ConfigService])
], InstagramRefreshScheduler);
//# sourceMappingURL=instagram-refresh.scheduler.js.map