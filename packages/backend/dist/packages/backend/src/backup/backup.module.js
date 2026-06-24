"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BackupModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const config_1 = require("@nestjs/config");
const backup_service_1 = require("./backup.service");
const backup_storage_service_1 = require("./backup-storage.service");
const backup_controller_1 = require("./backup.controller");
const backup_schema_1 = require("../schemas/backup.schema");
const safe_require_1 = require("../utils/safe-require");
let BackupModule = class BackupModule {
};
exports.BackupModule = BackupModule;
exports.BackupModule = BackupModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            safe_require_1.ScheduleModule.forRoot(),
            mongoose_1.MongooseModule.forFeature([{ name: backup_schema_1.Backup.name, schema: backup_schema_1.BackupSchema }]),
            config_1.ConfigModule,
        ],
        controllers: [backup_controller_1.BackupController],
        providers: [backup_service_1.BackupService, backup_storage_service_1.BackupStorageService],
        exports: [backup_service_1.BackupService, backup_storage_service_1.BackupStorageService],
    })
], BackupModule);
//# sourceMappingURL=backup.module.js.map