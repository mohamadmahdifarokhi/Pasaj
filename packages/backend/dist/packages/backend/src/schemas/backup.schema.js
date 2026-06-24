"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BackupSchema = exports.Backup = exports.BackupStatus = exports.BackupType = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
var BackupType;
(function (BackupType) {
    BackupType["FULL"] = "full";
    BackupType["INCREMENTAL"] = "incremental";
})(BackupType || (exports.BackupType = BackupType = {}));
var BackupStatus;
(function (BackupStatus) {
    BackupStatus["PENDING"] = "pending";
    BackupStatus["IN_PROGRESS"] = "in_progress";
    BackupStatus["COMPLETED"] = "completed";
    BackupStatus["FAILED"] = "failed";
    BackupStatus["VERIFIED"] = "verified";
})(BackupStatus || (exports.BackupStatus = BackupStatus = {}));
let Backup = class Backup {
    type;
    status;
    startedAt;
    completedAt;
    sizeBytes;
    location;
    checksum;
    errorMessage;
    durationMs;
    databaseName;
    verified;
    expiresAt;
    remoteLocation;
    remoteKey;
    createdAt;
    updatedAt;
};
exports.Backup = Backup;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: BackupType }),
    tslib_1.__metadata("design:type", String)
], Backup.prototype, "type", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: BackupStatus, default: BackupStatus.PENDING }),
    tslib_1.__metadata("design:type", String)
], Backup.prototype, "status", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", Date)
], Backup.prototype, "startedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], Backup.prototype, "completedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    tslib_1.__metadata("design:type", Number)
], Backup.prototype, "sizeBytes", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], Backup.prototype, "location", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], Backup.prototype, "checksum", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], Backup.prototype, "errorMessage", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Number)
], Backup.prototype, "durationMs", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], Backup.prototype, "databaseName", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    tslib_1.__metadata("design:type", Boolean)
], Backup.prototype, "verified", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", Date)
], Backup.prototype, "expiresAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], Backup.prototype, "remoteLocation", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", String)
], Backup.prototype, "remoteKey", void 0);
exports.Backup = Backup = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'backups', timestamps: true })
], Backup);
exports.BackupSchema = mongoose_1.SchemaFactory.createForClass(Backup);
exports.BackupSchema.index({ type: 1, status: 1 });
exports.BackupSchema.index({ startedAt: -1 });
exports.BackupSchema.index({ expiresAt: 1 });
//# sourceMappingURL=backup.schema.js.map