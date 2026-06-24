"use strict";
var ContentService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContentService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const content_schema_1 = require("../schemas/content.schema");
const user_schema_1 = require("../schemas/user.schema");
const content_indexing_service_1 = require("../search/content-indexing.service");
let ContentService = ContentService_1 = class ContentService {
    contentModel;
    userModel;
    contentIndexingService;
    logger = new common_1.Logger(ContentService_1.name);
    constructor(contentModel, userModel, contentIndexingService) {
        this.contentModel = contentModel;
        this.userModel = userModel;
        this.contentIndexingService = contentIndexingService;
    }
    apiBase() {
        return (process.env.API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
    }
    rewriteMediaUrls(obj) {
        if (!obj?.media)
            return obj;
        const apiBase = this.apiBase();
        const isInstagram = (url) => url.includes('cdninstagram.com') || url.includes('fbcdn.net');
        const rewriteImage = (url) => {
            if (!url)
                return url;
            if (url.startsWith('/api/uploads/'))
                return `${apiBase}${url}`;
            if (isInstagram(url))
                return `${apiBase}/api/media-proxy?url=${encodeURIComponent(url)}`;
            return url;
        };
        const rewriteVideo = (url) => {
            if (!url)
                return url;
            if (url.startsWith('/api/uploads/'))
                return `${apiBase}${url}`;
            if (isInstagram(url))
                return `${apiBase}/api/media-proxy/video?url=${encodeURIComponent(url)}`;
            return url;
        };
        if (obj.media.thumbnail)
            obj.media.thumbnail = rewriteImage(obj.media.thumbnail);
        const isVideo = obj.type === 'video';
        if (isVideo) {
            const rawPlayable = obj.sourceMetadata?.videoUrl || obj.media.original?.url || obj.media.original?.cdnUrl || '';
            const playable = rewriteVideo(rawPlayable);
            if (obj.media.original) {
                obj.media.original.url = playable;
                obj.media.original.cdnUrl = playable;
            }
            if (obj.sourceMetadata?.videoUrl)
                obj.sourceMetadata.videoUrl = playable;
        }
        else {
            if (obj.media.original?.url)
                obj.media.original.url = rewriteImage(obj.media.original.url);
            if (obj.media.original?.cdnUrl)
                obj.media.original.cdnUrl = rewriteImage(obj.media.original.cdnUrl);
        }
        return obj;
    }
    async getExploreContent(options) {
        const page = Math.max(1, options.page || 1);
        const limit = Math.min(50, Math.max(1, options.limit || 21));
        const skip = (page - 1) * limit;
        const query = {
            status: 'ready',
            visibility: 'public',
        };
        if (options.category) {
            query.category = options.category;
        }
        if (options.type) {
            query.type = options.type;
        }
        try {
            const rawCol = this.contentModel.collection;
            const [rawItems, total] = await Promise.all([
                rawCol.find(query).sort({ publishedAt: -1, createdAt: -1 }).skip(skip).limit(limit).toArray(),
                rawCol.countDocuments(query),
            ]);
            const userIds = [...new Set(rawItems.map((d) => d.userId?.toString()))];
            const userCol = this.userModel.collection;
            const users = await userCol.find({ _id: { $in: userIds.map(id => new mongoose_2.Types.ObjectId(id)) } }).toArray();
            const userMap = new Map(users.map((u) => [u._id.toString(), u.username || '']));
            const proxiedItems = rawItems.map((doc) => {
                const obj = { ...doc, _id: doc._id?.toString(), id: doc._id?.toString() };
                obj.username = userMap.get(doc.userId?.toString()) || '';
                return this.rewriteMediaUrls(obj);
            });
            const hasMore = skip + proxiedItems.length < total;
            this.logger.log(`Explore: fetched ${proxiedItems.length} items (page ${page}, total ${total})`);
            return {
                items: proxiedItems,
                total,
                page,
                limit,
                hasMore,
            };
        }
        catch (error) {
            this.logger.error('Failed to fetch explore content', error?.stack);
            throw error;
        }
    }
    async getContentByUsername(username, options = {}) {
        const user = await this.userModel.findOne({ username }).exec();
        if (!user) {
            throw new common_1.NotFoundException('کاربر یافت نشد');
        }
        return this.getContentByUserId(user._id.toString(), options);
    }
    async getContentByUserId(userId, options = {}) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const page = Math.max(1, options.page || 1);
        const limit = Math.min(50, Math.max(1, options.limit || 20));
        const skip = (page - 1) * limit;
        const query = {
            userId: new mongoose_2.Types.ObjectId(userId),
        };
        if (options.status) {
            query.status = options.status;
        }
        else {
            query.status = 'ready';
        }
        if (options.visibility) {
            query.visibility = options.visibility;
        }
        else {
            query.visibility = 'public';
        }
        try {
            const rawCol = this.contentModel.collection;
            const [rawItems, total] = await Promise.all([
                rawCol.find(query).sort({ publishedAt: -1, createdAt: -1 }).skip(skip).limit(limit).toArray(),
                rawCol.countDocuments(query),
            ]);
            const proxiedItems = rawItems.map((doc) => {
                const obj = { ...doc, _id: doc._id?.toString() };
                return this.rewriteMediaUrls(obj);
            });
            const hasMore = skip + proxiedItems.length < total;
            this.logger.log(`Fetched ${proxiedItems.length} content items for user ${userId} (page ${page}, total ${total})`);
            return {
                items: proxiedItems,
                total,
                page,
                limit,
                hasMore,
            };
        }
        catch (error) {
            this.logger.error(`Failed to fetch content for user ${userId}`, error?.stack);
            throw error;
        }
    }
    async getContentById(contentId) {
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        const rawCol = this.contentModel.collection;
        const doc = await rawCol.findOne({ _id: new mongoose_2.Types.ObjectId(contentId) });
        if (!doc) {
            throw new common_1.NotFoundException('محتوا یافت نشد');
        }
        const obj = { ...doc, _id: doc._id?.toString(), id: doc._id?.toString() };
        return this.rewriteMediaUrls(obj);
    }
    async incrementViews(contentId, isUnique = false) {
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        const updateFields = {
            $inc: {
                'analytics.views': 1,
            },
        };
        if (isUnique) {
            updateFields.$inc['analytics.uniqueViews'] = 1;
        }
        await this.contentModel.updateOne({ _id: new mongoose_2.Types.ObjectId(contentId) }, updateFields).exec();
    }
    async incrementEngagement(contentId, field) {
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        const updated = await this.contentModel
            .findByIdAndUpdate(new mongoose_2.Types.ObjectId(contentId), { $inc: { [`analytics.${field}`]: 1 } }, { new: true })
            .exec();
        if (!updated) {
            throw new common_1.NotFoundException('محتوا یافت نشد');
        }
        return { [field]: updated.analytics[field] ?? 0 };
    }
    async updateContent(contentId, userId, dto) {
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        const content = await this.contentModel.findById(contentId).exec();
        if (!content) {
            throw new common_1.NotFoundException('محتوا یافت نشد');
        }
        if (content.userId.toString() !== userId) {
            throw new common_1.BadRequestException('دسترسی غیرمجاز');
        }
        if (dto.title !== undefined) {
            content.title = dto.title;
            content.userEdited = { ...content.userEdited, title: true };
        }
        if (dto.description !== undefined) {
            content.description = dto.description;
            content.userEdited = { ...content.userEdited, description: true };
        }
        if (dto.tags !== undefined) {
            content.tags = dto.tags;
            content.userEdited = { ...content.userEdited, tags: true };
        }
        if (dto.category !== undefined) {
            content.category = dto.category;
            content.userEdited = { ...content.userEdited, category: true };
        }
        if (dto.visibility !== undefined)
            content.visibility = dto.visibility;
        if (dto.status !== undefined)
            content.status = dto.status;
        const updated = await content.save();
        await this.indexContent(updated);
        this.logger.log(`Content updated and re-indexed: ${contentId}`);
        return updated;
    }
    async deleteContent(contentId, userId) {
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        const content = await this.contentModel.findById(contentId).exec();
        if (!content) {
            throw new common_1.NotFoundException('محتوا یافت نشد');
        }
        if (content.userId.toString() !== userId) {
            throw new common_1.BadRequestException('دسترسی غیرمجاز');
        }
        await this.contentModel.deleteOne({ _id: new mongoose_2.Types.ObjectId(contentId) }).exec();
        await this.removeContentFromIndex(contentId);
        this.logger.log(`Content deleted and removed from index: ${contentId}`);
    }
    async indexContent(content) {
        try {
            await this.contentIndexingService.scheduleIndex({
                id: content._id.toString(),
                userId: content.userId.toString(),
                title: content.title,
                description: content.description,
                type: content.type,
                tags: content.tags ?? [],
                category: content.category,
                createdAt: content.createdAt ?? new Date(),
                viewCount: content.analytics?.views ?? 0,
            });
        }
        catch (error) {
            this.logger.error(`Failed to schedule index for content ${content._id}`, error);
        }
    }
    async removeContentFromIndex(contentId) {
        try {
            await this.contentIndexingService.scheduleDelete(contentId);
        }
        catch (error) {
            this.logger.error(`Failed to schedule index delete for content ${contentId}`, error);
        }
    }
};
exports.ContentService = ContentService;
exports.ContentService = ContentService = ContentService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        content_indexing_service_1.ContentIndexingService])
], ContentService);
//# sourceMappingURL=content.service.js.map