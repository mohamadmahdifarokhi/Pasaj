"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UploadModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const upload_controller_1 = require("./upload.controller");
const upload_service_1 = require("./upload.service");
const file_format_validator_service_1 = require("./file-format-validator.service");
const file_upload_security_service_1 = require("./file-upload-security.service");
const file_quarantine_service_1 = require("./file-quarantine.service");
const malware_scan_service_1 = require("./malware-scan.service");
const exif_strip_service_1 = require("./exif-strip.service");
const upload_security_interceptor_1 = require("./upload-security.interceptor");
const upload_session_schema_1 = require("../schemas/upload-session.schema");
const batch_upload_session_schema_1 = require("../schemas/batch-upload-session.schema");
const user_schema_1 = require("../schemas/user.schema");
const content_schema_1 = require("../schemas/content.schema");
const redis_1 = require("../redis");
const storage_module_1 = require("../storage/storage.module");
const subscription_module_1 = require("../subscription/subscription.module");
const search_module_1 = require("../search/search.module");
let UploadModule = class UploadModule {
};
exports.UploadModule = UploadModule;
exports.UploadModule = UploadModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: upload_session_schema_1.UploadSession.name, schema: upload_session_schema_1.UploadSessionSchema },
                { name: batch_upload_session_schema_1.BatchUploadSession.name, schema: batch_upload_session_schema_1.BatchUploadSessionSchema },
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
                { name: content_schema_1.Content.name, schema: content_schema_1.ContentSchema },
            ]),
            redis_1.RedisModule,
            storage_module_1.StorageModule,
            subscription_module_1.SubscriptionModule,
            search_module_1.SearchModule,
        ],
        controllers: [upload_controller_1.UploadController],
        providers: [
            upload_service_1.UploadService,
            file_format_validator_service_1.FileFormatValidatorService,
            file_upload_security_service_1.FileUploadSecurityService,
            file_quarantine_service_1.FileQuarantineService,
            malware_scan_service_1.MalwareScanService,
            exif_strip_service_1.ExifStripService,
            upload_security_interceptor_1.UploadSecurityInterceptor,
        ],
        exports: [
            upload_service_1.UploadService,
            file_format_validator_service_1.FileFormatValidatorService,
            file_upload_security_service_1.FileUploadSecurityService,
            file_quarantine_service_1.FileQuarantineService,
            malware_scan_service_1.MalwareScanService,
            exif_strip_service_1.ExifStripService,
        ],
    })
], UploadModule);
//# sourceMappingURL=upload.module.js.map