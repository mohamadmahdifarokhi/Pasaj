"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModerationSchema = exports.ModerationRecord = exports.ModerationAction = exports.ModerationStatus = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
var ModerationStatus;
(function (ModerationStatus) {
    ModerationStatus["PENDING"] = "pending";
    ModerationStatus["APPROVED"] = "approved";
    ModerationStatus["REMOVED"] = "removed";
    ModerationStatus["APPEALED"] = "appealed";
})(ModerationStatus || (exports.ModerationStatus = ModerationStatus = {}));
var ModerationAction;
(function (ModerationAction) {
    ModerationAction["FLAG"] = "flag";
    ModerationAction["REMOVE"] = "remove";
    ModerationAction["APPROVE"] = "approve";
    ModerationAction["APPEAL"] = "appeal";
    ModerationAction["APPEAL_APPROVED"] = "appeal_approved";
    ModerationAction["APPEAL_REJECTED"] = "appeal_rejected";
})(ModerationAction || (exports.ModerationAction = ModerationAction = {}));
let ModerationRecord = class ModerationRecord {
    contentId;
    contentOwnerId;
    status;
    flagCount;
    isHidden;
    auditLog;
    removalReason;
    moderatedBy;
    moderatedAt;
    appealText;
    appealedAt;
    ownerNotified;
    createdAt;
    updatedAt;
};
exports.ModerationRecord = ModerationRecord;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Content', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ModerationRecord.prototype, "contentId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ModerationRecord.prototype, "contentOwnerId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        enum: Object.values(ModerationStatus),
        default: ModerationStatus.PENDING,
        index: true,
    }),
    tslib_1.__metadata("design:type", String)
], ModerationRecord.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    tslib_1.__metadata("design:type", Number)
], ModerationRecord.prototype, "flagCount", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Boolean, default: false }),
    tslib_1.__metadata("design:type", Boolean)
], ModerationRecord.prototype, "isHidden", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: [
            {
                action: { type: String, enum: Object.values(ModerationAction), required: true },
                performedBy: { type: mongoose_2.Types.ObjectId, ref: 'User' },
                performedByRole: { type: String, enum: ['admin', 'visitor', 'system'], required: true },
                reason: { type: String },
                notes: { type: String },
                timestamp: { type: Date, required: true, default: Date.now },
            },
        ],
        default: [],
    }),
    tslib_1.__metadata("design:type", Array)
], ModerationRecord.prototype, "auditLog", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    tslib_1.__metadata("design:type", String)
], ModerationRecord.prototype, "removalReason", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User' }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ModerationRecord.prototype, "moderatedBy", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Date }),
    tslib_1.__metadata("design:type", Date)
], ModerationRecord.prototype, "moderatedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    tslib_1.__metadata("design:type", String)
], ModerationRecord.prototype, "appealText", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Date }),
    tslib_1.__metadata("design:type", Date)
], ModerationRecord.prototype, "appealedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Boolean, default: false }),
    tslib_1.__metadata("design:type", Boolean)
], ModerationRecord.prototype, "ownerNotified", void 0);
exports.ModerationRecord = ModerationRecord = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'moderation_records', timestamps: true })
], ModerationRecord);
exports.ModerationSchema = mongoose_1.SchemaFactory.createForClass(ModerationRecord);
exports.ModerationSchema.index({ contentId: 1 }, { unique: true });
exports.ModerationSchema.index({ status: 1, createdAt: -1 });
exports.ModerationSchema.index({ contentOwnerId: 1 });
exports.ModerationSchema.index({ isHidden: 1 });
//# sourceMappingURL=moderation.schema.js.map