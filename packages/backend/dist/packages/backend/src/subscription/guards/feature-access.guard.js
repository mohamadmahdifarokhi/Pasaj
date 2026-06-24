"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FeatureAccessGuard = exports.RequiresFeature = exports.REQUIRES_FEATURE = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const subscription_service_1 = require("../subscription.service");
exports.REQUIRES_FEATURE = 'requires_feature';
const RequiresFeature = (feature) => (0, common_1.SetMetadata)(exports.REQUIRES_FEATURE, feature);
exports.RequiresFeature = RequiresFeature;
let FeatureAccessGuard = class FeatureAccessGuard {
    reflector;
    subscriptionService;
    constructor(reflector, subscriptionService) {
        this.reflector = reflector;
        this.subscriptionService = subscriptionService;
    }
    async canActivate(context) {
        const requiredFeature = this.reflector.get(exports.REQUIRES_FEATURE, context.getHandler());
        if (!requiredFeature) {
            return true;
        }
        const request = context.switchToHttp().getRequest();
        const userId = request.user?.userId || request.user?.id;
        if (!userId) {
            throw new common_1.ForbiddenException('User not authenticated');
        }
        const hasAccess = await this.subscriptionService.checkFeatureAccess(userId, requiredFeature);
        if (!hasAccess) {
            throw new common_1.ForbiddenException(`This feature requires a subscription tier that includes '${requiredFeature}'. Please upgrade your plan.`);
        }
        return true;
    }
};
exports.FeatureAccessGuard = FeatureAccessGuard;
exports.FeatureAccessGuard = FeatureAccessGuard = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [core_1.Reflector,
        subscription_service_1.SubscriptionService])
], FeatureAccessGuard);
//# sourceMappingURL=feature-access.guard.js.map