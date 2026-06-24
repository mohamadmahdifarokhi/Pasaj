"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportJobSchema = exports.ImportJob = exports.ImportErrorSchema = exports.ImportError = exports.ImportedItemSchema = exports.ImportedItem = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let ImportedItem = class ImportedItem {
    sourceId;
    sourceUrl;
    contentId;
    status;
    error;
};
exports.ImportedItem = ImportedItem;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], ImportedItem.prototype, "sourceId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], ImportedItem.prototype, "sourceUrl", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Content' }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ImportedItem.prototype, "contentId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        enum: ['pending', 'downloading', 'processing', 'completed', 'failed'],
        default: 'pending',
    }),
    tslib_1.__metadata("design:type", String)
], ImportedItem.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], ImportedItem.prototype, "error", void 0);
exports.ImportedItem = ImportedItem = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ _id: false })
], ImportedItem);
exports.ImportedItemSchema = mongoose_1.SchemaFactory.createForClass(ImportedItem);
let ImportError = class ImportError {
    item;
    error;
    timestamp;
};
exports.ImportError = ImportError;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], ImportError.prototype, "item", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], ImportError.prototype, "error", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: () => new Date() }),
    tslib_1.__metadata("design:type", Date)
], ImportError.prototype, "timestamp", void 0);
exports.ImportError = ImportError = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ _id: false })
], ImportError);
exports.ImportErrorSchema = mongoose_1.SchemaFactory.createForClass(ImportError);
let ImportJob = class ImportJob {
    userId;
    source;
    sourceUsername;
    options;
    status;
    progress;
    items;
    errors;
    server;
    startedAt;
    completedAt;
    createdAt;
    updatedAt;
};
exports.ImportJob = ImportJob;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ImportJob.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['instagram', 'youtube', 'tiktok'] }),
    tslib_1.__metadata("design:type", String)
], ImportJob.prototype, "source", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], ImportJob.prototype, "sourceUsername", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            contentTypes: { type: [String], default: ['posts'] },
            dateRange: {
                type: {
                    start: { type: Date },
                    end: { type: Date },
                },
            },
            maxItems: { type: Number },
            includeCarousels: { type: Boolean, default: true },
        },
        required: true,
    }),
    tslib_1.__metadata("design:type", Object)
], ImportJob.prototype, "options", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        enum: ['pending', 'processing', 'completed', 'failed', 'cancelled'],
        default: 'pending',
    }),
    tslib_1.__metadata("design:type", String)
], ImportJob.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            total: { type: Number, default: 0 },
            completed: { type: Number, default: 0 },
            failed: { type: Number, default: 0 },
            currentItem: { type: String },
        },
        required: true,
        default: () => ({ total: 0, completed: 0, failed: 0 }),
    }),
    tslib_1.__metadata("design:type", Object)
], ImportJob.prototype, "progress", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [exports.ImportedItemSchema], default: [] }),
    tslib_1.__metadata("design:type", Array)
], ImportJob.prototype, "items", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [exports.ImportErrorSchema], default: [] }),
    tslib_1.__metadata("design:type", Array)
], ImportJob.prototype, "errors", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['iran', 'foreign'], default: 'iran' }),
    tslib_1.__metadata("design:type", String)
], ImportJob.prototype, "server", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], ImportJob.prototype, "startedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], ImportJob.prototype, "completedAt", void 0);
exports.ImportJob = ImportJob = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'import_jobs', timestamps: true })
], ImportJob);
exports.ImportJobSchema = mongoose_1.SchemaFactory.createForClass(ImportJob);
exports.ImportJobSchema.index({ userId: 1 });
exports.ImportJobSchema.index({ status: 1 });
exports.ImportJobSchema.index({ userId: 1, status: 1 });
exports.ImportJobSchema.index({ createdAt: -1 });
exports.ImportJobSchema.index({ source: 1, sourceUsername: 1 });
//# sourceMappingURL=import-job.schema.js.map