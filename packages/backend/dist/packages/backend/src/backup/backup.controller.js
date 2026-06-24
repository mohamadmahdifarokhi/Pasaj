"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BackupController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const backup_service_1 = require("./backup.service");
const backup_schema_1 = require("../schemas/backup.schema");
let BackupController = class BackupController {
    backupService;
    constructor(backupService) {
        this.backupService = backupService;
    }
    async listBackups(type, status, limit, skip) {
        const parsedType = type;
        const parsedStatus = status;
        const parsedLimit = limit ? parseInt(limit, 10) : 50;
        const parsedSkip = skip ? parseInt(skip, 10) : 0;
        if (type && !Object.values(backup_schema_1.BackupType).includes(parsedType)) {
            throw new common_1.BadRequestException(`نوع پشتیبان نامعتبر است: ${type}`);
        }
        if (status && !Object.values(backup_schema_1.BackupStatus).includes(parsedStatus)) {
            throw new common_1.BadRequestException(`وضعیت پشتیبان نامعتبر است: ${status}`);
        }
        const { backups, total } = await this.backupService.listBackups({
            type: parsedType,
            status: parsedStatus,
            limit: parsedLimit,
            skip: parsedSkip,
        });
        return {
            backups,
            total,
            limit: parsedLimit,
            skip: parsedSkip,
        };
    }
    async getBackup(id) {
        const backup = await this.backupService.getBackupById(id);
        if (!backup) {
            throw new common_1.NotFoundException('پشتیبان یافت نشد');
        }
        return backup;
    }
    async triggerFullBackup() {
        const backup = await this.backupService.createFullBackup();
        return {
            message: 'پشتیبان‌گیری کامل آغاز شد',
            backup,
        };
    }
    async triggerIncrementalBackup() {
        const backup = await this.backupService.createIncrementalBackup();
        return {
            message: 'پشتیبان‌گیری افزایشی آغاز شد',
            backup,
        };
    }
};
exports.BackupController = BackupController;
tslib_1.__decorate([
    (0, common_1.Get)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Query)('type')),
    tslib_1.__param(1, (0, common_1.Query)('status')),
    tslib_1.__param(2, (0, common_1.Query)('limit')),
    tslib_1.__param(3, (0, common_1.Query)('skip')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], BackupController.prototype, "listBackups", null);
tslib_1.__decorate([
    (0, common_1.Get)(':id'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], BackupController.prototype, "getBackup", null);
tslib_1.__decorate([
    (0, common_1.Post)('full'),
    (0, common_1.HttpCode)(common_1.HttpStatus.ACCEPTED),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], BackupController.prototype, "triggerFullBackup", null);
tslib_1.__decorate([
    (0, common_1.Post)('incremental'),
    (0, common_1.HttpCode)(common_1.HttpStatus.ACCEPTED),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], BackupController.prototype, "triggerIncrementalBackup", null);
exports.BackupController = BackupController = tslib_1.__decorate([
    (0, common_1.Controller)('admin/backups'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__metadata("design:paramtypes", [backup_service_1.BackupService])
], BackupController);
//# sourceMappingURL=backup.controller.js.map