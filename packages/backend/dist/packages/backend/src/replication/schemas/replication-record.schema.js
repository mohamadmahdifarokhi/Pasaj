"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReplicationRecordSchema = exports.ReplicationRecord = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let ReplicationRecord = class ReplicationRecord {
    contentId;
    userId;
    direction;
    status;
    priority;
    sourceFileUrl;
    fileName;
    contentType;
    checksumSha256;
    fileSize;
    destinationUrl;
    isNewContent;
    contentCreatedAt;
    attempts;
    maxAttempts;
    lastAttemptAt;
    completedAt;
    error;
    errorHistory;
    nextRetryAt;
    processingTimeMs;
    checksumVerified;
    bullJobId;
    metadata;
};
exports.ReplicationRecord = ReplicationRecord;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Content', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ReplicationRecord.prototype, "contentId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ReplicationRecord.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        enum: ['iran_to_foreign', 'foreign_to_iran'],
    }),
    tslib_1.__metadata("design:type", String)
], ReplicationRecord.prototype, "direction", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        enum: ['pending', 'queued', 'in_progress', 'completed', 'failed', 'retrying'],
        default: 'pending',
    }),
    tslib_1.__metadata("design:type", String)
], ReplicationRecord.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        enum: ['critical', 'high', 'normal', 'low'],
        default: 'normal',
    }),
    tslib_1.__metadata("design:type", String)
], ReplicationRecord.prototype, "priority", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], ReplicationRecord.prototype, "sourceFileUrl", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], ReplicationRecord.prototype, "fileName", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], ReplicationRecord.prototype, "contentType", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], ReplicationRecord.prototype, "checksumSha256", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", Number)
], ReplicationRecord.prototype, "fileSize", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], ReplicationRecord.prototype, "destinationUrl", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    tslib_1.__metadata("design:type", Boolean)
], ReplicationRecord.prototype, "isNewContent", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], ReplicationRecord.prototype, "contentCreatedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    tslib_1.__metadata("design:type", Number)
], ReplicationRecord.prototype, "attempts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 5 }),
    tslib_1.__metadata("design:type", Number)
], ReplicationRecord.prototype, "maxAttempts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], ReplicationRecord.prototype, "lastAttemptAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], ReplicationRecord.prototype, "completedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], ReplicationRecord.prototype, "error", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    tslib_1.__metadata("design:type", Array)
], ReplicationRecord.prototype, "errorHistory", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], ReplicationRecord.prototype, "nextRetryAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Number)
], ReplicationRecord.prototype, "processingTimeMs", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    tslib_1.__metadata("design:type", Boolean)
], ReplicationRecord.prototype, "checksumVerified", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    tslib_1.__metadata("design:type", String)
], ReplicationRecord.prototype, "bullJobId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            title: { type: String },
            type: { type: String, enum: ['video', 'image'] },
            originalSource: { type: String, enum: ['upload', 'instagram', 'scrape'] },
        },
    }),
    tslib_1.__metadata("design:type", Object)
], ReplicationRecord.prototype, "metadata", void 0);
exports.ReplicationRecord = ReplicationRecord = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'replication_records', timestamps: true })
], ReplicationRecord);
exports.ReplicationRecordSchema = mongoose_1.SchemaFactory.createForClass(ReplicationRecord);
exports.ReplicationRecordSchema.index({ contentId: 1, direction: 1 }, { unique: true });
exports.ReplicationRecordSchema.index({ status: 1 });
exports.ReplicationRecordSchema.index({ userId: 1 });
exports.ReplicationRecordSchema.index({ priority: 1, createdAt: 1 });
exports.ReplicationRecordSchema.index({ status: 1, nextRetryAt: 1 });
exports.ReplicationRecordSchema.index({ isNewContent: -1, createdAt: -1 });
//# sourceMappingURL=replication-record.schema.js.map