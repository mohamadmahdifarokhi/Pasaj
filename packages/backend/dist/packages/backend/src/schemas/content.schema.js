"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContentSchema = exports.Content = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let Content = class Content {
    userId;
    type;
    title;
    description;
    caption;
    source;
    sourceMetadata;
    media;
    metadata;
    products;
    tags;
    category;
    status;
    errorMessage;
    errorHistory;
    visibility;
    analytics;
    publishedAt;
    userEdited;
};
exports.Content = Content;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], Content.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['video', 'image'] }),
    tslib_1.__metadata("design:type", String)
], Content.prototype, "type", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], Content.prototype, "title", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], Content.prototype, "description", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], Content.prototype, "caption", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['upload', 'instagram', 'scrape'] }),
    tslib_1.__metadata("design:type", String)
], Content.prototype, "source", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            instagramUrl: { type: String },
            instagramId: { type: String },
            originalCaption: { type: String },
            originalDate: { type: Date },
            instagramLikes: { type: Number, default: 0 },
            instagramComments: { type: Number, default: 0 },
            instagramViews: { type: Number, default: 0 },
            instagramSaves: { type: Number, default: 0 },
            videoUrl: { type: String },
            instagramCommentsData: { type: [{ username: String, text: String, likes: Number, timestamp: String, source: String }], default: [] },
            externalPlatform: { type: String },
            externalLikes: { type: Number, default: 0 },
            externalComments: { type: Number, default: 0 },
            externalViews: { type: Number, default: 0 },
            externalSaves: { type: Number, default: 0 },
            externalShares: { type: Number, default: 0 },
        },
    }),
    tslib_1.__metadata("design:type", Object)
], Content.prototype, "sourceMetadata", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            original: {
                url: { type: String, required: true },
                cdnUrl: { type: String, required: true },
                size: { type: Number, required: true },
            },
            processed: [
                {
                    url: { type: String },
                    cdnUrl: { type: String },
                    size: { type: Number },
                    quality: { type: String },
                    resolution: { type: String },
                },
            ],
            thumbnail: { type: String, required: true },
        },
        required: true,
    }),
    tslib_1.__metadata("design:type", Object)
], Content.prototype, "media", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            duration: { type: Number },
            resolution: {
                width: { type: Number, required: true },
                height: { type: Number, required: true },
            },
            size: { type: Number, required: true },
            format: { type: String, required: true },
            codec: { type: String },
        },
        required: true,
    }),
    tslib_1.__metadata("design:type", Object)
], Content.prototype, "metadata", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: [
            {
                productId: { type: mongoose_2.Types.ObjectId, ref: 'Product', required: true },
                timestamp: { type: Number },
                position: {
                    x: { type: Number },
                    y: { type: Number },
                },
            },
        ],
        default: [],
    }),
    tslib_1.__metadata("design:type", Array)
], Content.prototype, "products", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    tslib_1.__metadata("design:type", Array)
], Content.prototype, "tags", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], Content.prototype, "category", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['processing', 'ready', 'failed'], default: 'processing' }),
    tslib_1.__metadata("design:type", String)
], Content.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], Content.prototype, "errorMessage", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    tslib_1.__metadata("design:type", Array)
], Content.prototype, "errorHistory", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['public', 'private', 'unlisted'], default: 'public' }),
    tslib_1.__metadata("design:type", String)
], Content.prototype, "visibility", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            views: { type: Number, default: 0 },
            uniqueViews: { type: Number, default: 0 },
            averageWatchTime: { type: Number },
            completionRate: { type: Number },
            likes: { type: Number, default: 0 },
            comments: { type: Number, default: 0 },
            saves: { type: Number, default: 0 },
            shares: { type: Number, default: 0 },
        },
        default: { views: 0, uniqueViews: 0, likes: 0, comments: 0, saves: 0, shares: 0 },
    }),
    tslib_1.__metadata("design:type", Object)
], Content.prototype, "analytics", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], Content.prototype, "publishedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: { title: Boolean, description: Boolean, tags: Boolean, category: Boolean }, default: {} }),
    tslib_1.__metadata("design:type", Object)
], Content.prototype, "userEdited", void 0);
exports.Content = Content = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'content', timestamps: true })
], Content);
exports.ContentSchema = mongoose_1.SchemaFactory.createForClass(Content);
exports.ContentSchema.index({ userId: 1 });
exports.ContentSchema.index({ status: 1 });
exports.ContentSchema.index({ createdAt: -1 });
exports.ContentSchema.index({ publishedAt: -1 });
exports.ContentSchema.index({ tags: 1 });
exports.ContentSchema.index({ userId: 1, status: 1 });
exports.ContentSchema.index({ userId: 1, publishedAt: -1 });
exports.ContentSchema.index({ userId: 1, createdAt: -1 });
//# sourceMappingURL=content.schema.js.map