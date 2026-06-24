"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModerationModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const moderation_controller_1 = require("./moderation.controller");
const moderation_service_1 = require("./moderation.service");
const content_filter_service_1 = require("./content-filter.service");
const compliance_monitor_service_1 = require("./compliance-monitor.service");
const moderation_schema_1 = require("../schemas/moderation.schema");
const content_schema_1 = require("../schemas/content.schema");
const user_schema_1 = require("../schemas/user.schema");
const email_module_1 = require("../email/email.module");
const safe_require_1 = require("../utils/safe-require");
let ModerationModule = class ModerationModule {
};
exports.ModerationModule = ModerationModule;
exports.ModerationModule = ModerationModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: moderation_schema_1.ModerationRecord.name, schema: moderation_schema_1.ModerationSchema },
                { name: content_schema_1.Content.name, schema: content_schema_1.ContentSchema },
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
            ]),
            email_module_1.EmailModule,
            safe_require_1.ScheduleModule.forRoot(),
        ],
        controllers: [moderation_controller_1.ModerationController],
        providers: [moderation_service_1.ModerationService, content_filter_service_1.ContentFilterService, compliance_monitor_service_1.ComplianceMonitorService],
        exports: [moderation_service_1.ModerationService, content_filter_service_1.ContentFilterService, compliance_monitor_service_1.ComplianceMonitorService],
    })
], ModerationModule);
//# sourceMappingURL=moderation.module.js.map