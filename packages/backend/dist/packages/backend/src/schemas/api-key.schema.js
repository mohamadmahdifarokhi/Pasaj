"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiKeySchema = exports.ApiKey = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let ApiKey = class ApiKey {
    userId;
    keyHash;
    keyPrefix;
    name;
    lastUsedAt;
    revokedAt;
    createdAt;
    updatedAt;
};
exports.ApiKey = ApiKey;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, index: true }),
    tslib_1.__metadata("design:type", mongoose_2.Types.ObjectId)
], ApiKey.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true, unique: true }),
    tslib_1.__metadata("design:type", String)
], ApiKey.prototype, "keyHash", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true }),
    tslib_1.__metadata("design:type", String)
], ApiKey.prototype, "keyPrefix", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true, trim: true, maxlength: 100 }),
    tslib_1.__metadata("design:type", String)
], ApiKey.prototype, "name", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Date, default: null }),
    tslib_1.__metadata("design:type", Date)
], ApiKey.prototype, "lastUsedAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Date, default: null }),
    tslib_1.__metadata("design:type", Date)
], ApiKey.prototype, "revokedAt", void 0);
exports.ApiKey = ApiKey = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'api_keys', timestamps: true })
], ApiKey);
exports.ApiKeySchema = mongoose_1.SchemaFactory.createForClass(ApiKey);
exports.ApiKeySchema.index({ userId: 1, revokedAt: 1 });
//# sourceMappingURL=api-key.schema.js.map