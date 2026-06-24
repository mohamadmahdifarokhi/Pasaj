"use strict";
var InstagramSyncService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InstagramSyncService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const content_schema_1 = require("../schemas/content.schema");
const user_schema_1 = require("../schemas/user.schema");
const apify_instagram_service_1 = require("./apify-instagram.service");
const hikerapi_service_1 = require("./hikerapi.service");
const wallet_service_1 = require("../wallet/wallet.service");
const DEFAULT_COST_PER_REQUEST_IRR = 1200;
let InstagramSyncService = InstagramSyncService_1 = class InstagramSyncService {
    contentModel;
    userModel;
    apify;
    hikerApi;
    walletService;
    logger = new common_1.Logger(InstagramSyncService_1.name);
    costPerRequest;
    constructor(contentModel, userModel, apify, hikerApi, walletService) {
        this.contentModel = contentModel;
        this.userModel = userModel;
        this.apify = apify;
        this.hikerApi = hikerApi;
        this.walletService = walletService;
        this.costPerRequest = parseInt(process.env.SYNC_COST_PER_REQUEST_IRR || '', 10) || DEFAULT_COST_PER_REQUEST_IRR;
    }
    async syncUserPosts(userId, instagramUsername, maxPosts = 20) {
        this.logger.log(`Starting Instagram sync for @${instagramUsername} (user: ${userId})`);
        if (this.hikerApi.isConfigured) {
            return this.syncWithHikerApi(userId, instagramUsername, maxPosts);
        }
        return this.syncWithApify(userId, instagramUsername, maxPosts);
    }
    async syncWithHikerApi(userId, instagramUsername, maxPosts) {
        this.hikerApi.resetRequestCount();
        const profile = await this.hikerApi.getUserProfile(instagramUsername);
        if (!profile) {
            return { imported: 0, updated: 0, skipped: 0, errors: 0, total: 0, requestsUsed: 1, totalCostIRR: 0 };
        }
        if (profile.isPrivate) {
            this.logger.warn(`Profile @${instagramUsername} is private`);
            return { imported: 0, updated: 0, skipped: 0, errors: 0, total: 0, requestsUsed: 1, totalCostIRR: 0 };
        }
        const estimatedRequests = Math.ceil(maxPosts / 12) + maxPosts * 2;
        const estimatedCost = estimatedRequests * this.costPerRequest;
        const balance = await this.walletService.getBalance(userId);
        if (balance < estimatedCost) {
            this.logger.warn(`Insufficient wallet balance for sync: ${balance} < ${estimatedCost} IRR`);
            return {
                imported: 0, updated: 0, skipped: 0, errors: 0, total: 0,
                requestsUsed: 0, totalCostIRR: 0,
                errorCode: 'INSUFFICIENT_BALANCE',
                balance,
                requiredBalance: estimatedCost,
            };
        }
        const posts = await this.hikerApi.getAllUserPosts(profile.pk, maxPosts);
        if (posts.length === 0) {
            const cost = this.hikerApi.totalRequests * this.costPerRequest;
            return { imported: 0, updated: 0, skipped: 0, errors: 0, total: 0, requestsUsed: this.hikerApi.totalRequests, totalCostIRR: cost };
        }
        const rawCol = this.contentModel.collection;
        const existingDocs = await rawCol.find({
            userId: new mongoose_2.Types.ObjectId(userId),
            'sourceMetadata.instagramId': { $in: posts.map(p => p.id) },
        }, { projection: { 'sourceMetadata.instagramId': 1, 'sourceMetadata.instagramCommentsData': 1 } }).toArray();
        const existingMap = new Map();
        for (const doc of existingDocs) {
            existingMap.set(doc.sourceMetadata?.instagramId, doc);
        }
        let imported = 0;
        let updated = 0;
        let skipped = 0;
        let errors = 0;
        for (const post of posts) {
            try {
                const existing = existingMap.get(post.id);
                if (existing) {
                    const hasComments = existing.sourceMetadata?.instagramCommentsData?.length > 0;
                    const updateFields = {
                        'sourceMetadata.instagramLikes': post.likesCount,
                        'sourceMetadata.instagramComments': post.commentsCount,
                        'sourceMetadata.instagramViews': post.viewsCount,
                        updatedAt: new Date(),
                    };
                    const existingCommentCount = existing.sourceMetadata?.instagramCommentsData?.length || 0;
                    if (!hasComments || (post.commentsCount > existingCommentCount * 1.5 && post.commentsCount > existingCommentCount + 5)) {
                        const comments = await this.hikerApi.getAllPostComments(post.id, 500);
                        if (comments.length > 0) {
                            updateFields['sourceMetadata.instagramCommentsData'] = comments.map(c => ({
                                username: c.username,
                                text: c.text,
                                likes: c.likes,
                                timestamp: c.timestamp,
                                source: 'instagram',
                            }));
                            updateFields['sourceMetadata.instagramComments'] = comments.length;
                        }
                    }
                    await rawCol.updateOne({ _id: existing._id }, { $set: updateFields });
                    updated++;
                }
                else {
                    const comments = await this.hikerApi.getAllPostComments(post.id, 500);
                    const content = {
                        userId: new mongoose_2.Types.ObjectId(userId),
                        type: post.type,
                        title: post.caption
                            ? post.caption.slice(0, 100).replace(/\n/g, ' ')
                            : `پست اینستاگرام @${instagramUsername}`,
                        description: post.caption || '',
                        caption: post.caption || '',
                        source: 'instagram',
                        sourceMetadata: {
                            instagramUrl: post.url,
                            instagramId: post.id,
                            originalCaption: post.caption,
                            originalDate: post.timestamp,
                            instagramLikes: post.likesCount,
                            instagramComments: comments.length || post.commentsCount,
                            instagramViews: post.viewsCount,
                            instagramSaves: 0,
                            instagramCommentsData: comments.map(c => ({
                                username: c.username,
                                text: c.text,
                                likes: c.likes,
                                timestamp: c.timestamp,
                                source: 'instagram',
                            })),
                        },
                        media: {
                            original: {
                                url: post.videoUrl || post.displayUrl || '',
                                cdnUrl: post.videoUrl || post.displayUrl || '',
                                size: 0,
                            },
                            thumbnail: post.displayUrl || '',
                        },
                        metadata: {
                            resolution: { width: 1080, height: 1080 },
                            size: 0,
                            format: post.type === 'video' ? 'mp4' : 'jpg',
                        },
                        products: [],
                        tags: this.extractHashtags(post.caption),
                        status: 'ready',
                        visibility: 'public',
                        analytics: {
                            views: post.viewsCount || post.likesCount || 0,
                            uniqueViews: 0,
                            likes: 0,
                            comments: 0,
                            saves: 0,
                            shares: 0,
                        },
                        publishedAt: post.timestamp,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    };
                    await rawCol.insertOne(content);
                    imported++;
                    this.logger.debug(`Imported post ${post.id} for @${instagramUsername} (${comments.length} comments)`);
                }
            }
            catch (err) {
                this.logger.error(`Failed to process post ${post.id}: ${err.message}`);
                errors++;
            }
        }
        const requestsUsed = this.hikerApi.totalRequests;
        const totalCostIRR = requestsUsed * this.costPerRequest;
        if (totalCostIRR > 0) {
            try {
                await this.walletService.chargeFixed(userId, totalCostIRR, `سینک اینستاگرام: ${requestsUsed} ریکوئست (${imported} جدید، ${updated} آپدیت)`, 'import_job');
                this.logger.log(`Charged wallet: ${totalCostIRR} IRR for ${requestsUsed} requests`);
            }
            catch (err) {
                this.logger.warn(`Wallet charge failed (${totalCostIRR} IRR): ${err.message}`);
            }
        }
        this.logger.log(`HikerAPI sync complete for @${instagramUsername}: ${imported} imported, ${updated} updated, ${skipped} skipped, ${errors} errors (${requestsUsed} requests, ${totalCostIRR} IRR)`);
        return { imported, updated, skipped, errors, total: posts.length, requestsUsed, totalCostIRR };
    }
    async syncWithApify(userId, instagramUsername, maxPosts) {
        const estimatedRequests = Math.ceil(maxPosts / 12) + maxPosts;
        const estimatedCost = estimatedRequests * this.costPerRequest;
        const balance = await this.walletService.getBalance(userId);
        if (balance < estimatedCost) {
            this.logger.warn(`Insufficient wallet balance for Apify sync: ${balance} < ${estimatedCost} IRR`);
            return {
                imported: 0, updated: 0, skipped: 0, errors: 0, total: 0,
                requestsUsed: 0, totalCostIRR: 0,
                errorCode: 'INSUFFICIENT_BALANCE',
                balance,
                requiredBalance: estimatedCost,
            };
        }
        const posts = await this.apify.fetchUserPosts(instagramUsername, maxPosts);
        if (posts.length === 0) {
            this.logger.warn(`No posts returned for @${instagramUsername}`);
            return { imported: 0, updated: 0, skipped: 0, errors: 0, total: 0, requestsUsed: 0, totalCostIRR: 0 };
        }
        let imported = 0;
        let skipped = 0;
        let errors = 0;
        for (const post of posts) {
            try {
                const existing = await this.contentModel.findOne({
                    userId: new mongoose_2.Types.ObjectId(userId),
                    'sourceMetadata.instagramId': post.instagramId,
                }).lean();
                if (existing) {
                    skipped++;
                    continue;
                }
                const content = new this.contentModel({
                    userId: new mongoose_2.Types.ObjectId(userId),
                    type: post.type,
                    title: post.caption
                        ? post.caption.slice(0, 100).replace(/\n/g, ' ')
                        : `پست اینستاگرام @${instagramUsername}`,
                    description: post.caption || '',
                    caption: post.caption || '',
                    source: 'instagram',
                    sourceMetadata: {
                        instagramUrl: post.url,
                        instagramId: post.instagramId,
                        originalCaption: post.caption,
                        originalDate: post.timestamp,
                        instagramLikes: post.likesCount,
                        instagramComments: post.commentsCount,
                        instagramViews: 0,
                        videoUrl: post.videoUrl || undefined,
                    },
                    media: {
                        original: {
                            url: (post.type === 'video' ? post.videoUrl : post.displayUrl) || post.displayUrl || post.videoUrl || '',
                            cdnUrl: (post.type === 'video' ? post.videoUrl : post.displayUrl) || post.displayUrl || post.videoUrl || '',
                            size: 0,
                        },
                        thumbnail: post.displayUrl || '',
                    },
                    metadata: {
                        resolution: { width: 1080, height: 1080 },
                        size: 0,
                        format: post.type === 'video' ? 'mp4' : 'jpg',
                    },
                    products: [],
                    tags: this.extractHashtags(post.caption),
                    status: 'ready',
                    visibility: 'public',
                    analytics: {
                        views: post.likesCount || 0,
                        uniqueViews: 0,
                    },
                    publishedAt: post.timestamp,
                });
                await content.save();
                imported++;
            }
            catch (err) {
                this.logger.error(`Failed to import post ${post.instagramId}: ${err.message}`);
                errors++;
            }
        }
        const actualCost = (imported + skipped) * this.costPerRequest;
        if (actualCost > 0) {
            try {
                await this.walletService.chargeFixed(userId, actualCost, `سینک اینستاگرام (Apify): ${imported} پست جدید، ${skipped} تکراری`, 'import_job');
                this.logger.log(`Charged wallet (Apify): ${actualCost} IRR for ${imported + skipped} posts`);
            }
            catch (err) {
                this.logger.warn(`Wallet charge failed: ${err.message}`);
            }
        }
        this.logger.log(`Apify sync complete for @${instagramUsername}: ${imported} imported, ${skipped} skipped, ${errors} errors`);
        return { imported, updated: 0, skipped, errors, total: posts.length, requestsUsed: imported + skipped, totalCostIRR: actualCost };
    }
    extractHashtags(caption) {
        if (!caption)
            return [];
        const matches = caption.match(/#[\w\u0600-\u06FF]+/g) || [];
        return matches.map(tag => tag.slice(1)).slice(0, 20);
    }
    estimateSyncCost(maxPosts, existingPostCount = 0) {
        const newPosts = Math.max(0, maxPosts - existingPostCount);
        const existingPosts = Math.min(existingPostCount, maxPosts);
        const breakdown = [
            { label: 'دریافت پروفایل', requests: 1 },
            { label: `لیست پست‌ها (${maxPosts} پست)`, requests: Math.ceil(maxPosts / 12) },
            { label: `کامنت‌های پست‌های جدید (${newPosts} پست)`, requests: newPosts * 2 },
            { label: `آپدیت engagement (${existingPosts} پست)`, requests: 0 },
        ];
        const estimatedRequests = breakdown.reduce((sum, b) => sum + b.requests, 0);
        const estimatedCostIRR = estimatedRequests * this.costPerRequest;
        return { estimatedRequests, estimatedCostIRR, breakdown };
    }
    get isApifyConfigured() {
        return this.apify.isConfigured;
    }
    get isHikerApiConfigured() {
        return this.hikerApi.isConfigured;
    }
    get isConfigured() {
        return this.hikerApi.isConfigured || this.apify.isConfigured;
    }
};
exports.InstagramSyncService = InstagramSyncService;
exports.InstagramSyncService = InstagramSyncService = InstagramSyncService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        apify_instagram_service_1.ApifyInstagramService,
        hikerapi_service_1.HikerApiService,
        wallet_service_1.WalletService])
], InstagramSyncService);
//# sourceMappingURL=instagram-sync.service.js.map