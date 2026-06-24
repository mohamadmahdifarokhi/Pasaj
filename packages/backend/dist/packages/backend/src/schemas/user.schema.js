"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserSchema = exports.User = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
let User = class User {
    email;
    username;
    phone;
    passwordHash;
    profile;
    instagram;
    subscription;
    settings;
    lastLoginAt;
    isAdmin;
    passwordReset;
    socialAccounts;
    createdAt;
    updatedAt;
};
exports.User = User;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true, lowercase: true, trim: true }),
    tslib_1.__metadata("design:type", String)
], User.prototype, "email", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true, lowercase: true, trim: true }),
    tslib_1.__metadata("design:type", String)
], User.prototype, "username", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], User.prototype, "phone", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    tslib_1.__metadata("design:type", String)
], User.prototype, "passwordHash", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            displayName: { type: String, required: true },
            avatar: { type: String },
            bio: { type: String },
            website: { type: String },
        },
        required: true,
    }),
    tslib_1.__metadata("design:type", Object)
], User.prototype, "profile", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            username: { type: String },
            verified: { type: Boolean, default: false },
            verifiedAt: { type: Date },
        },
        default: { verified: false },
    }),
    tslib_1.__metadata("design:type", Object)
], User.prototype, "instagram", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            plan: { type: String, enum: ['free', 'pro', 'enterprise'], default: 'free' },
            status: { type: String, enum: ['active', 'cancelled', 'expired'], default: 'active' },
            currentPeriodEnd: { type: Date },
        },
        required: true,
    }),
    tslib_1.__metadata("design:type", Object)
], User.prototype, "subscription", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            language: { type: String, enum: ['fa', 'en'], default: 'fa' },
            timezone: { type: String, default: 'Asia/Tehran' },
            notifications: {
                type: {
                    email: { type: Boolean, default: true },
                    push: { type: Boolean, default: true },
                    sms: { type: Boolean, default: false },
                },
                default: { email: true, push: true, sms: false },
            },
        },
        default: {},
    }),
    tslib_1.__metadata("design:type", Object)
], User.prototype, "settings", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)(),
    tslib_1.__metadata("design:type", Date)
], User.prototype, "lastLoginAt", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ type: Boolean, default: false }),
    tslib_1.__metadata("design:type", Boolean)
], User.prototype, "isAdmin", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            token: { type: String },
            expiresAt: { type: Date },
        },
    }),
    tslib_1.__metadata("design:type", Object)
], User.prototype, "passwordReset", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: {
            telegram: { username: String, verified: { type: Boolean, default: false } },
            whatsapp: { number: String, verified: { type: Boolean, default: false } },
            bale: { number: String, verified: { type: Boolean, default: false } },
            eitaa: { username: String, verified: { type: Boolean, default: false } },
        },
        default: {},
    }),
    tslib_1.__metadata("design:type", Object)
], User.prototype, "socialAccounts", void 0);
exports.User = User = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'users', timestamps: true })
], User);
exports.UserSchema = mongoose_1.SchemaFactory.createForClass(User);
exports.UserSchema.index({ 'instagram.username': 1 }, {
    unique: true,
    partialFilterExpression: { 'instagram.verified': true },
    name: 'instagram_username_verified_unique',
    background: true,
});
//# sourceMappingURL=user.schema.js.map