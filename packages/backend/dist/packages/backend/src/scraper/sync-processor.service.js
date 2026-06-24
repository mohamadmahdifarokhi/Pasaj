"use strict";
var SyncProcessorService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SyncProcessorService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const content_schema_1 = require("../schemas/content.schema");
const user_schema_1 = require("../schemas/user.schema");
const sync_job_schema_1 = require("./sync-job.schema");
const apify_instagram_service_1 = require("./apify-instagram.service");
const hikerapi_service_1 = require("./hikerapi.service");
const wallet_service_1 = require("../wallet/wallet.service");
const rabbitmq_service_1 = require("../queue/rabbitmq.service");
const media_download_service_1 = require("../storage/media-download.service");
const DEFAULT_COST_PER_REQUEST_IRR = 1200;
let SyncProcessorService = SyncProcessorService_1 = class SyncProcessorService {
    contentModel;
    userModel;
    syncJobModel;
    apify;
    hikerApi;
    walletService;
    rabbitMQ;
    mediaDownload;
    logger = new common_1.Logger(SyncProcessorService_1.name);
    costPerRequest;
    constructor(contentModel, userModel, syncJobModel, apify, hikerApi, walletService, rabbitMQ, mediaDownload) {
        this.contentModel = contentModel;
        this.userModel = userModel;
        this.syncJobModel = syncJobModel;
        this.apify = apify;
        this.hikerApi = hikerApi;
        this.walletService = walletService;
        this.rabbitMQ = rabbitMQ;
        this.mediaDownload = mediaDownload;
        this.costPerRequest = parseInt(process.env.SYNC_COST_PER_REQUEST_IRR || '', 10) || DEFAULT_COST_PER_REQUEST_IRR;
    }
    async onModuleInit() {
        await this.rabbitMQ.subscribe(rabbitmq_service_1.QUEUES.INSTAGRAM_SYNC, async (msg) => {
            await this.processJob(msg.jobId);
        });
        this.logger.log('SyncProcessorService subscribed to instagram.sync queue');
    }
    async processJob(jobId) {
        const rawCol = this.syncJobModel.collection;
        const job = await rawCol.findOne({ _id: new mongoose_2.Types.ObjectId(jobId) });
        if (!job) {
            this.logger.error(`Sync job ${jobId} not found`);
            return;
        }
        if (job.status !== 'queued') {
            this.logger.warn(`Sync job ${jobId} is not queued (status: ${job.status})`);
            return;
        }
        const userId = job.userId.toString();
        const igUsername = job.instagramUsername;
        const maxPosts = job.maxPosts || 20;
        await rawCol.updateOne({ _id: job._id }, {
            $set: { status: 'running', startedAt: new Date(), updatedAt: new Date() },
        });
        this.logger.log(`Processing sync job ${jobId} for @${igUsername}`);
        try {
            if (this.hikerApi.isConfigured) {
                await this.processWithHikerApi(job._id, userId, igUsername, maxPosts);
            }
            else {
                await this.processWithApify(job._id, userId, igUsername, maxPosts);
            }
            this.downloadMediaInBackground(userId);
        }
        catch (err) {
            this.logger.error(`Sync job ${jobId} failed: ${err.message}`);
            await rawCol.updateOne({ _id: job._id }, {
                $set: { status: 'failed', errorMessage: err.message, completedAt: new Date(), updatedAt: new Date() },
            });
        }
    }
    downloadMediaInBackground(userId) {
        void this.mediaDownload
            .downloadAllForUser(userId)
            .then((r) => {
            this.logger.log(`Media localization for user ${userId}: ${r.downloaded} downloaded, ${r.skipped} skipped, ${r.failed} failed`);
        })
            .catch((e) => {
            this.logger.warn(`Media localization failed for user ${userId}: ${e?.message}`);
        });
    }
    async processWithHikerApi(jobId, userId, igUsername, maxPosts) {
        const rawCol = this.syncJobModel.collection;
        const contentCol = this.contentModel.collection;
        this.hikerApi.resetRequestCount();
        const profile = await this.hikerApi.getUserProfile(igUsername);
        if (!profile) {
            await rawCol.updateOne({ _id: jobId }, {
                $set: { status: 'failed', errorMessage: 'پروفایل یافت نشد', completedAt: new Date() },
            });
            return;
        }
        if (profile.isPrivate) {
            await rawCol.updateOne({ _id: jobId }, {
                $set: { status: 'failed', errorMessage: 'پروفایل خصوصی است', completedAt: new Date() },
            });
            return;
        }
        await this.updateJobProgress(jobId, { provider: 'hikerapi' });
        const posts = await this.hikerApi.getAllUserPosts(profile.pk, maxPosts);
        if (posts.length === 0) {
            await rawCol.updateOne({ _id: jobId }, {
                $set: { status: 'completed', totalPosts: 0, completedAt: new Date(), requestsUsed: this.hikerApi.totalRequests },
            });
            return;
        }
        await this.updateJobProgress(jobId, { totalPosts: posts.length });
        const existingDocs = await contentCol.find({
            userId: new mongoose_2.Types.ObjectId(userId),
            'sourceMetadata.instagramId': { $in: posts.map(p => p.id) },
        }, { projection: { 'sourceMetadata.instagramId': 1, 'sourceMetadata.instagramCommentsData': 1, 'userEdited': 1 } }).toArray();
        const existingMap = new Map();
        for (const doc of existingDocs) {
            existingMap.set(doc.sourceMetadata?.instagramId, doc);
        }
        let imported = 0, updated = 0, skipped = 0, errors = 0;
        for (let i = 0; i < posts.length; i++) {
            const post = posts[i];
            const requestsBefore = this.hikerApi.totalRequests;
            try {
                const existing = existingMap.get(post.id);
                const postTitle = (post.caption || '').slice(0, 50) || `پست ${i + 1}`;
                if (existing) {
                    const hasComments = existing.sourceMetadata?.instagramCommentsData?.length > 0;
                    const userEdited = existing.userEdited || {};
                    const updateFields = {
                        'sourceMetadata.instagramLikes': post.likesCount,
                        'sourceMetadata.instagramComments': post.commentsCount,
                        'sourceMetadata.instagramViews': post.viewsCount,
                        updatedAt: new Date(),
                    };
                    if (!userEdited.title && post.caption) {
                        updateFields.title = post.caption.slice(0, 100).replace(/\n/g, ' ');
                    }
                    if (!userEdited.description && post.caption) {
                        updateFields.description = post.caption;
                        updateFields.caption = post.caption;
                    }
                    const existingCommentCount = existing.sourceMetadata?.instagramCommentsData?.length || 0;
                    if (!hasComments || (post.commentsCount > existingCommentCount * 1.5 && post.commentsCount > existingCommentCount + 5)) {
                        const comments = await this.hikerApi.getAllPostComments(post.id, 500);
                        if (comments.length > 0) {
                            updateFields['sourceMetadata.instagramCommentsData'] = comments.map(c => ({
                                username: c.username, text: c.text, likes: c.likes, timestamp: c.timestamp, source: 'instagram',
                            }));
                            updateFields['sourceMetadata.instagramComments'] = comments.length;
                        }
                    }
                    await contentCol.updateOne({ _id: existing._id }, { $set: updateFields });
                    updated++;
                    const requestsUsed = this.hikerApi.totalRequests - requestsBefore;
                    const cost = requestsUsed * this.costPerRequest;
                    await this.addProgressEntry(jobId, post.id, postTitle, 'updated', cost, requestsUsed);
                }
                else {
                    const comments = await this.hikerApi.getAllPostComments(post.id, 500);
                    const content = {
                        userId: new mongoose_2.Types.ObjectId(userId),
                        type: post.type,
                        title: post.caption ? post.caption.slice(0, 100).replace(/\n/g, ' ') : `پست اینستاگرام @${igUsername}`,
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
                            videoUrl: post.videoUrl || undefined,
                            instagramCommentsData: comments.map(c => ({
                                username: c.username, text: c.text, likes: c.likes, timestamp: c.timestamp, source: 'instagram',
                            })),
                        },
                        media: {
                            original: { url: post.videoUrl || post.displayUrl || '', cdnUrl: post.videoUrl || post.displayUrl || '', size: 0 },
                            thumbnail: post.displayUrl || '',
                        },
                        metadata: { resolution: { width: 1080, height: 1080 }, size: 0, format: post.type === 'video' ? 'mp4' : 'jpg' },
                        products: [],
                        tags: this.extractHashtags(post.caption),
                        status: 'ready',
                        visibility: 'public',
                        analytics: { views: post.viewsCount || post.likesCount || 0, uniqueViews: 0, likes: 0, comments: 0, saves: 0, shares: 0 },
                        publishedAt: post.timestamp,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    };
                    await contentCol.insertOne(content);
                    imported++;
                    const requestsUsed = this.hikerApi.totalRequests - requestsBefore;
                    const cost = requestsUsed * this.costPerRequest;
                    await this.addProgressEntry(jobId, post.id, postTitle, 'imported', cost, requestsUsed);
                }
            }
            catch (err) {
                errors++;
                const requestsUsed = this.hikerApi.totalRequests - requestsBefore;
                const cost = requestsUsed * this.costPerRequest;
                await this.addProgressEntry(jobId, post.id, (post.caption || '').slice(0, 50), 'error', cost, requestsUsed);
                this.logger.warn(`Error processing post ${post.id}: ${err.message}`);
            }
            await this.updateJobProgress(jobId, {
                processedPosts: i + 1,
                importedPosts: imported,
                updatedPosts: updated,
                skippedPosts: skipped,
                errorPosts: errors,
                requestsUsed: this.hikerApi.totalRequests,
                totalCostIRR: this.hikerApi.totalRequests * this.costPerRequest,
            });
        }
        const totalRequests = this.hikerApi.totalRequests;
        const totalCost = totalRequests * this.costPerRequest;
        if (totalCost > 0) {
            try {
                await this.walletService.chargeFixed(userId, totalCost, `سینک اینستاگرام: ${totalRequests} ریکوئست (${imported} جدید، ${updated} آپدیت)`, 'import_job');
            }
            catch (err) {
                this.logger.warn(`Wallet charge failed: ${err.message}`);
            }
        }
        await rawCol.updateOne({ _id: jobId }, {
            $set: {
                status: 'completed',
                completedAt: new Date(),
                updatedAt: new Date(),
                importedPosts: imported,
                updatedPosts: updated,
                skippedPosts: skipped,
                errorPosts: errors,
                requestsUsed: totalRequests,
                totalCostIRR: totalCost,
            },
        });
        this.logger.log(`Sync job ${jobId} completed: ${imported} imported, ${updated} updated (${totalRequests} requests, ${totalCost} IRR)`);
    }
    async processWithApify(jobId, userId, igUsername, maxPosts) {
        const rawCol = this.syncJobModel.collection;
        const contentCol = this.contentModel.collection;
        await this.updateJobProgress(jobId, { provider: 'apify' });
        const posts = await this.apify.fetchUserPosts(igUsername, maxPosts);
        if (posts.length === 0) {
            await rawCol.updateOne({ _id: jobId }, {
                $set: { status: 'failed', errorMessage: 'پروفایل خصوصی است یا پستی ندارد', completedAt: new Date() },
            });
            return;
        }
        await this.updateJobProgress(jobId, { totalPosts: posts.length });
        let imported = 0, skipped = 0, errors = 0;
        for (let i = 0; i < posts.length; i++) {
            const post = posts[i];
            const postTitle = (post.caption || '').slice(0, 50) || `پست ${i + 1}`;
            try {
                const existing = await contentCol.findOne({
                    userId: new mongoose_2.Types.ObjectId(userId),
                    'sourceMetadata.instagramId': post.instagramId,
                });
                if (existing) {
                    skipped++;
                    await this.addProgressEntry(jobId, post.instagramId, postTitle, 'skipped', 0, 0);
                }
                else {
                    const content = {
                        userId: new mongoose_2.Types.ObjectId(userId),
                        type: post.type,
                        title: post.caption ? post.caption.slice(0, 100).replace(/\n/g, ' ') : `پست اینستاگرام @${igUsername}`,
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
                        },
                        media: {
                            original: { url: post.displayUrl || post.videoUrl || '', cdnUrl: post.displayUrl || post.videoUrl || '', size: 0 },
                            thumbnail: post.displayUrl || '',
                        },
                        metadata: { resolution: { width: 1080, height: 1080 }, size: 0, format: post.type === 'video' ? 'mp4' : 'jpg' },
                        products: [],
                        tags: this.extractHashtags(post.caption),
                        status: 'ready',
                        visibility: 'public',
                        analytics: { views: post.likesCount || 0, uniqueViews: 0, likes: 0, comments: 0, saves: 0, shares: 0 },
                        publishedAt: post.timestamp,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    };
                    await contentCol.insertOne(content);
                    imported++;
                    const cost = this.costPerRequest;
                    await this.addProgressEntry(jobId, post.instagramId, postTitle, 'imported', cost, 1);
                }
            }
            catch (err) {
                errors++;
                await this.addProgressEntry(jobId, post.instagramId, postTitle, 'error', 0, 0);
            }
            await this.updateJobProgress(jobId, {
                processedPosts: i + 1,
                importedPosts: imported,
                skippedPosts: skipped,
                errorPosts: errors,
            });
        }
        const totalCost = imported * this.costPerRequest;
        if (totalCost > 0) {
            try {
                await this.walletService.chargeFixed(userId, totalCost, `سینک اینستاگرام (Apify): ${imported} پست جدید`, 'import_job');
            }
            catch (err) {
                this.logger.warn(`Wallet charge failed: ${err.message}`);
            }
        }
        await rawCol.updateOne({ _id: jobId }, {
            $set: {
                status: 'completed', completedAt: new Date(), updatedAt: new Date(),
                importedPosts: imported, skippedPosts: skipped, errorPosts: errors,
                requestsUsed: imported + skipped, totalCostIRR: totalCost,
            },
        });
    }
    async updateJobProgress(jobId, fields) {
        const rawCol = this.syncJobModel.collection;
        await rawCol.updateOne({ _id: jobId }, { $set: { ...fields, updatedAt: new Date() } });
    }
    async addProgressEntry(jobId, postId, title, action, cost, requests) {
        const rawCol = this.syncJobModel.collection;
        await rawCol.updateOne({ _id: jobId }, {
            $push: { progressLog: { postId, title: title.slice(0, 60), action, cost, requests, timestamp: new Date() } },
        });
    }
    extractHashtags(caption) {
        if (!caption)
            return [];
        const matches = caption.match(/#[\w\u0600-\u06FF]+/g) || [];
        return matches.map(tag => tag.slice(1)).slice(0, 20);
    }
};
exports.SyncProcessorService = SyncProcessorService;
exports.SyncProcessorService = SyncProcessorService = SyncProcessorService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__param(2, (0, mongoose_1.InjectModel)(sync_job_schema_1.SyncJob.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        apify_instagram_service_1.ApifyInstagramService,
        hikerapi_service_1.HikerApiService,
        wallet_service_1.WalletService,
        rabbitmq_service_1.RabbitMQService,
        media_download_service_1.MediaDownloadService])
], SyncProcessorService);
//# sourceMappingURL=sync-processor.service.js.map