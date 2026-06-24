"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BatchUploadSessionSchema = exports.BatchUploadSession = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let BatchUploadSession = class BatchUploadSession {
    userId;
    totalFiles;
    uploadSessions;
    status;
    progress;
    failedFiles;
    expiresAt;
    createdAt;
    updatedAt;
};
exports.BatchUploadSession = BatchUploadSession;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], BatchUploadSession.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", Number)
], BatchUploadSession.prototype, "totalFiles", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [mongoose_2.Types.ObjectId], ref: 'UploadSession', default: [] }),
    tslib_1.__metadata("design:type", Array)
], BatchUploadSession.prototype, "uploadSessions", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        enum: ['pending', 'uploading', 'completed', 'partial', 'failed', 'cancelled'],
        default: 'pending',
    }),
    tslib_1.__metadata("design:type", String)
], BatchUploadSession.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            total: { type: Number, required: true },
            completed: { type: Number, default: 0 },
            failed: { type: Number, default: 0 },
            uploading: { type: Number, default: 0 },
            pending: { type: Number, default: 0 },
        },
        required: true,
    }),
    tslib_1.__metadata("design:type", Object)
], BatchUploadSession.prototype, "progress", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    tslib_1.__metadata("design:type", Array)
], BatchUploadSession.prototype, "failedFiles", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], BatchUploadSession.prototype, "expiresAt", void 0);
exports.BatchUploadSession = BatchUploadSession = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'batch_upload_sessions', timestamps: true })
], BatchUploadSession);
exports.BatchUploadSessionSchema = mongoose_1.SchemaFactory.createForClass(BatchUploadSession);
exports.BatchUploadSessionSchema.index({ userId: 1 });
exports.BatchUploadSessionSchema.index({ status: 1 });
exports.BatchUploadSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
exports.BatchUploadSessionSchema.index({ userId: 1, status: 1 });
exports.BatchUploadSessionSchema.index({ createdAt: -1 });
//# sourceMappingURL=batch-upload-session.schema.js.map