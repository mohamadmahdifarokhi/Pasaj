"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SyncJobSchema = exports.SyncJob = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let SyncJob = class SyncJob {
    userId;
    instagramUsername;
    status;
    maxPosts;
    totalPosts;
    processedPosts;
    importedPosts;
    updatedPosts;
    skippedPosts;
    errorPosts;
    requestsUsed;
    totalCostIRR;
    progressLog;
    errorMessage;
    provider;
    startedAt;
    completedAt;
    createdAt;
    updatedAt;
};
exports.SyncJob = SyncJob;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, index: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], SyncJob.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], SyncJob.prototype, "instagramUsername", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['queued', 'running', 'completed', 'failed'], default: 'queued' }),
    tslib_1.__metadata("design:type", String)
], SyncJob.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    tslib_1.__metadata("design:type", Number)
], SyncJob.prototype, "maxPosts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    tslib_1.__metadata("design:type", Number)
], SyncJob.prototype, "totalPosts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    tslib_1.__metadata("design:type", Number)
], SyncJob.prototype, "processedPosts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    tslib_1.__metadata("design:type", Number)
], SyncJob.prototype, "importedPosts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    tslib_1.__metadata("design:type", Number)
], SyncJob.prototype, "updatedPosts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    tslib_1.__metadata("design:type", Number)
], SyncJob.prototype, "skippedPosts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    tslib_1.__metadata("design:type", Number)
], SyncJob.prototype, "errorPosts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    tslib_1.__metadata("design:type", Number)
], SyncJob.prototype, "requestsUsed", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    tslib_1.__metadata("design:type", Number)
], SyncJob.prototype, "totalCostIRR", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [{ postId: String, title: String, action: String, cost: Number, requests: Number, timestamp: Date }], default: [] }),
    tslib_1.__metadata("design:type", Array)
], SyncJob.prototype, "progressLog", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], SyncJob.prototype, "errorMessage", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 'apify' }),
    tslib_1.__metadata("design:type", String)
], SyncJob.prototype, "provider", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], SyncJob.prototype, "startedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], SyncJob.prototype, "completedAt", void 0);
exports.SyncJob = SyncJob = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'sync_jobs', timestamps: true })
], SyncJob);
exports.SyncJobSchema = mongoose_1.SchemaFactory.createForClass(SyncJob);
exports.SyncJobSchema.index({ userId: 1, status: 1 });
exports.SyncJobSchema.index({ createdAt: -1 });
//# sourceMappingURL=sync-job.schema.js.map