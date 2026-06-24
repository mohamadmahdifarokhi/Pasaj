"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorefrontsModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const storefronts_controller_1 = require("./storefronts.controller");
const storefronts_service_1 = require("./storefronts.service");
const branding_asset_service_1 = require("./branding-asset.service");
const dns_verification_service_1 = require("./dns-verification.service");
const ssl_provisioning_service_1 = require("./ssl-provisioning.service");
const domain_monitor_service_1 = require("./domain-monitor.service");
const storefront_schema_1 = require("../schemas/storefront.schema");
const user_schema_1 = require("../schemas/user.schema");
const auth_module_1 = require("../auth/auth.module");
const subscription_module_1 = require("../subscription/subscription.module");
const email_module_1 = require("../email/email.module");
const safe_require_1 = require("../utils/safe-require");
let StorefrontsModule = class StorefrontsModule {
};
exports.StorefrontsModule = StorefrontsModule;
exports.StorefrontsModule = StorefrontsModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: storefront_schema_1.Storefront.name, schema: storefront_schema_1.StorefrontSchema },
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
            ]),
            (0, common_1.forwardRef)(() => auth_module_1.AuthModule),
            subscription_module_1.SubscriptionModule,
            email_module_1.EmailModule,
            safe_require_1.ScheduleModule.forRoot(),
        ],
        controllers: [storefronts_controller_1.StorefrontsController],
        providers: [
            storefronts_service_1.StorefrontsService,
            branding_asset_service_1.BrandingAssetService,
            dns_verification_service_1.DnsVerificationService,
            ssl_provisioning_service_1.SslProvisioningService,
            domain_monitor_service_1.DomainMonitorService,
        ],
        exports: [storefronts_service_1.StorefrontsService, dns_verification_service_1.DnsVerificationService, ssl_provisioning_service_1.SslProvisioningService],
    })
], StorefrontsModule);
//# sourceMappingURL=storefronts.module.js.map