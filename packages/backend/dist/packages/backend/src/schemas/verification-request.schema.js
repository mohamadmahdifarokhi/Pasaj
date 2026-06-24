"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VerificationRequestSchema = exports.VerificationRequest = exports.VerificationStatus = exports.VerificationMethod = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
var VerificationMethod;
(function (VerificationMethod) {
    VerificationMethod["OAUTH"] = "oauth";
    VerificationMethod["VERIFICATION_CODE"] = "verification_code";
    VerificationMethod["BIO_LINK"] = "bio_link";
    VerificationMethod["SCREENSHOT"] = "screenshot";
    VerificationMethod["MANUAL_REVIEW"] = "manual_review";
})(VerificationMethod || (exports.VerificationMethod = VerificationMethod = {}));
var VerificationStatus;
(function (VerificationStatus) {
    VerificationStatus["PENDING"] = "pending";
    VerificationStatus["IN_PROGRESS"] = "in_progress";
    VerificationStatus["COMPLETED"] = "completed";
    VerificationStatus["FAILED"] = "failed";
})(VerificationStatus || (exports.VerificationStatus = VerificationStatus = {}));
let VerificationRequest = class VerificationRequest {
    userId;
    instagramUsername;
    platform;
    method;
    status;
    verificationCode;
    verificationUrl;
    screenshotUrl;
    attempts;
    verifiedAt;
    expiresAt;
    failureReason;
    createdAt;
    updatedAt;
};
exports.VerificationRequest = VerificationRequest;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, index: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], VerificationRequest.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, trim: true }),
    tslib_1.__metadata("design:type", String)
], VerificationRequest.prototype, "instagramUsername", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 'instagram' }),
    tslib_1.__metadata("design:type", String)
], VerificationRequest.prototype, "platform", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: String,
        enum: Object.values(VerificationMethod),
        required: true,
    }),
    tslib_1.__metadata("design:type", String)
], VerificationRequest.prototype, "method", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: String,
        enum: Object.values(VerificationStatus),
        default: VerificationStatus.PENDING,
        index: true,
    }),
    tslib_1.__metadata("design:type", String)
], VerificationRequest.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String, length: 8 }),
    tslib_1.__metadata("design:type", String)
], VerificationRequest.prototype, "verificationCode", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    tslib_1.__metadata("design:type", String)
], VerificationRequest.prototype, "verificationUrl", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    tslib_1.__metadata("design:type", String)
], VerificationRequest.prototype, "screenshotUrl", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: [
            {
                timestamp: { type: Date, required: true },
                method: { type: String, enum: Object.values(VerificationMethod), required: true },
                status: { type: String, enum: ['success', 'failed'], required: true },
                notes: { type: String },
            },
        ],
        default: [],
    }),
    tslib_1.__metadata("design:type", Array)
], VerificationRequest.prototype, "attempts", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Date }),
    tslib_1.__metadata("design:type", Date)
], VerificationRequest.prototype, "verifiedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Date }),
    tslib_1.__metadata("design:type", Date)
], VerificationRequest.prototype, "expiresAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    tslib_1.__metadata("design:type", String)
], VerificationRequest.prototype, "failureReason", void 0);
exports.VerificationRequest = VerificationRequest = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'verification_requests', timestamps: true })
], VerificationRequest);
exports.VerificationRequestSchema = mongoose_1.SchemaFactory.createForClass(VerificationRequest);
exports.VerificationRequestSchema.index({ userId: 1, status: 1 });
exports.VerificationRequestSchema.index({ instagramUsername: 1 });
exports.VerificationRequestSchema.index({ createdAt: 1 });
//# sourceMappingURL=verification-request.schema.js.map