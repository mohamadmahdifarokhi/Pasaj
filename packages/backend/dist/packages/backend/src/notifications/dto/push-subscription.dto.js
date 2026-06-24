"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SendPushNotificationDto = exports.PushSubscriptionDto = exports.PushSubscriptionKeysDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
class PushSubscriptionKeysDto {
    p256dh;
    auth;
}
exports.PushSubscriptionKeysDto = PushSubscriptionKeysDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], PushSubscriptionKeysDto.prototype, "p256dh", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], PushSubscriptionKeysDto.prototype, "auth", void 0);
class PushSubscriptionDto {
    endpoint;
    keys;
}
exports.PushSubscriptionDto = PushSubscriptionDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, sanitize_decorator_1.SanitizeUrl)(),
    tslib_1.__metadata("design:type", String)
], PushSubscriptionDto.prototype, "endpoint", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsObject)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => PushSubscriptionKeysDto),
    tslib_1.__metadata("design:type", PushSubscriptionKeysDto)
], PushSubscriptionDto.prototype, "keys", void 0);
class SendPushNotificationDto {
    title;
    body;
    icon;
    badge;
    data;
    actions;
}
exports.SendPushNotificationDto = SendPushNotificationDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], SendPushNotificationDto.prototype, "title", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], SendPushNotificationDto.prototype, "body", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizeUrl)(),
    tslib_1.__metadata("design:type", String)
], SendPushNotificationDto.prototype, "icon", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizeUrl)(),
    tslib_1.__metadata("design:type", String)
], SendPushNotificationDto.prototype, "badge", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsObject)(),
    tslib_1.__metadata("design:type", Object)
], SendPushNotificationDto.prototype, "data", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsObject)(),
    tslib_1.__metadata("design:type", Array)
], SendPushNotificationDto.prototype, "actions", void 0);
//# sourceMappingURL=push-subscription.dto.js.map