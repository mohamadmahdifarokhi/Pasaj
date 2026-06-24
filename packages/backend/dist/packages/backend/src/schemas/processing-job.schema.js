"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProcessingJobSchema = exports.ProcessingJob = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let ProcessingJob = class ProcessingJob {
    userId;
    contentId;
    jobId;
    jobType;
    status;
    jobData;
    result;
    error;
    errorHistory;
    attempts;
    maxAttempts;
    startedAt;
    completedAt;
    failedAt;
    nextRetryAt;
    processingMetrics;
};
exports.ProcessingJob = ProcessingJob;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ProcessingJob.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Content', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ProcessingJob.prototype, "contentId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], ProcessingJob.prototype, "jobId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['video-compression', 'thumbnail-generation', 'metadata-extraction', 'bulk-import'] }),
    tslib_1.__metadata("design:type", String)
], ProcessingJob.prototype, "jobType", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['queued', 'processing', 'completed', 'failed', 'retrying'], default: 'queued' }),
    tslib_1.__metadata("design:type", String)
], ProcessingJob.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Object }),
    tslib_1.__metadata("design:type", Object)
], ProcessingJob.prototype, "jobData", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Object }),
    tslib_1.__metadata("design:type", Object)
], ProcessingJob.prototype, "result", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], ProcessingJob.prototype, "error", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    tslib_1.__metadata("design:type", Array)
], ProcessingJob.prototype, "errorHistory", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    tslib_1.__metadata("design:type", Number)
], ProcessingJob.prototype, "attempts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 3 }),
    tslib_1.__metadata("design:type", Number)
], ProcessingJob.prototype, "maxAttempts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], ProcessingJob.prototype, "startedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], ProcessingJob.prototype, "completedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], ProcessingJob.prototype, "failedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], ProcessingJob.prototype, "nextRetryAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Object }),
    tslib_1.__metadata("design:type", Object)
], ProcessingJob.prototype, "processingMetrics", void 0);
exports.ProcessingJob = ProcessingJob = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'processing_jobs', timestamps: true })
], ProcessingJob);
exports.ProcessingJobSchema = mongoose_1.SchemaFactory.createForClass(ProcessingJob);
exports.ProcessingJobSchema.index({ userId: 1 });
exports.ProcessingJobSchema.index({ contentId: 1 });
exports.ProcessingJobSchema.index({ jobId: 1 }, { unique: true });
exports.ProcessingJobSchema.index({ status: 1 });
exports.ProcessingJobSchema.index({ userId: 1, status: 1 });
exports.ProcessingJobSchema.index({ createdAt: -1 });
exports.ProcessingJobSchema.index({ nextRetryAt: 1 }, { sparse: true });
//# sourceMappingURL=processing-job.schema.js.map