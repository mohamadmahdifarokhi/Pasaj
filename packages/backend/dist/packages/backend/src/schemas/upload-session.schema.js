"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UploadSessionSchema = exports.UploadSession = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let UploadSession = class UploadSession {
    userId;
    fileName;
    fileSize;
    mimeType;
    contentType;
    totalChunks;
    chunkSize;
    uploadedChunks;
    status;
    errorMessage;
    metadata;
    contentId;
    expiresAt;
    createdAt;
    updatedAt;
};
exports.UploadSession = UploadSession;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], UploadSession.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], UploadSession.prototype, "fileName", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", Number)
], UploadSession.prototype, "fileSize", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], UploadSession.prototype, "mimeType", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['video', 'image'] }),
    tslib_1.__metadata("design:type", String)
], UploadSession.prototype, "contentType", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", Number)
], UploadSession.prototype, "totalChunks", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 5242880 }),
    tslib_1.__metadata("design:type", Number)
], UploadSession.prototype, "chunkSize", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: [Number], default: [] }),
    tslib_1.__metadata("design:type", Array)
], UploadSession.prototype, "uploadedChunks", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: ['pending', 'uploading', 'completed', 'failed', 'cancelled'], default: 'pending' }),
    tslib_1.__metadata("design:type", String)
], UploadSession.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], UploadSession.prototype, "errorMessage", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            title: { type: String },
            description: { type: String },
            caption: { type: String },
            tags: { type: [String], default: [] },
            category: { type: String },
        },
    }),
    tslib_1.__metadata("design:type", Object)
], UploadSession.prototype, "metadata", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], UploadSession.prototype, "contentId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], UploadSession.prototype, "expiresAt", void 0);
exports.UploadSession = UploadSession = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'upload_sessions', timestamps: true })
], UploadSession);
exports.UploadSessionSchema = mongoose_1.SchemaFactory.createForClass(UploadSession);
exports.UploadSessionSchema.index({ userId: 1 });
exports.UploadSessionSchema.index({ status: 1 });
exports.UploadSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
exports.UploadSessionSchema.index({ userId: 1, status: 1 });
exports.UploadSessionSchema.index({ createdAt: -1 });
//# sourceMappingURL=upload-session.schema.js.map