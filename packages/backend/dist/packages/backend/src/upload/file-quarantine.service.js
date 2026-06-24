"use strict";
var FileQuarantineService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.FileQuarantineService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const fs = tslib_1.__importStar(require("fs/promises"));
const path = tslib_1.__importStar(require("path"));
const crypto = tslib_1.__importStar(require("crypto"));
let FileQuarantineService = FileQuarantineService_1 = class FileQuarantineService {
    logger = new common_1.Logger(FileQuarantineService_1.name);
    QUARANTINE_DIR;
    quarantineLog = [];
    constructor() {
        this.QUARANTINE_DIR = process.env.QUARANTINE_DIR || '/tmp/pasaj-quarantine';
        this.ensureQuarantineDirExists();
    }
    async quarantineBuffer(fileBuffer, reason, userId, originalFilename) {
        const fileHash = this.calculateHash(fileBuffer);
        const quarantineFilename = `${Date.now()}-${fileHash.slice(0, 16)}.quarantine`;
        const quarantinePath = path.join(this.QUARANTINE_DIR, quarantineFilename);
        try {
            await fs.writeFile(quarantinePath, fileBuffer, { mode: 0o600 });
            this.logger.warn(`File quarantined: ${quarantineFilename} | Reason: ${reason} | User: ${userId || 'unknown'} | Original: ${originalFilename || 'unknown'}`);
        }
        catch (error) {
            this.logger.error(`Failed to write quarantine file: ${error.message}`);
        }
        const record = {
            originalPath: 'in-memory',
            quarantinePath,
            fileHash,
            reason,
            quarantinedAt: new Date(),
            userId,
            originalFilename,
        };
        this.quarantineLog.push(record);
        return record;
    }
    async quarantineFile(filePath, reason, userId, originalFilename) {
        let fileHash = 'unknown';
        try {
            const fileBuffer = await fs.readFile(filePath);
            fileHash = this.calculateHash(fileBuffer);
        }
        catch (error) {
            this.logger.error(`Could not read file for hashing: ${error.message}`);
        }
        const quarantineFilename = `${Date.now()}-${fileHash.slice(0, 16)}.quarantine`;
        const quarantinePath = path.join(this.QUARANTINE_DIR, quarantineFilename);
        try {
            await fs.rename(filePath, quarantinePath);
            await fs.chmod(quarantinePath, 0o600);
            this.logger.warn(`File moved to quarantine: ${quarantineFilename} | Reason: ${reason} | User: ${userId || 'unknown'}`);
        }
        catch (error) {
            try {
                const fileBuffer = await fs.readFile(filePath);
                await fs.writeFile(quarantinePath, fileBuffer, { mode: 0o600 });
                await fs.unlink(filePath);
                this.logger.warn(`File copied to quarantine (cross-device): ${quarantineFilename}`);
            }
            catch (copyError) {
                this.logger.error(`Failed to quarantine file: ${copyError.message}`);
            }
        }
        const record = {
            originalPath: filePath,
            quarantinePath,
            fileHash,
            reason,
            quarantinedAt: new Date(),
            userId,
            originalFilename,
        };
        this.quarantineLog.push(record);
        return record;
    }
    getQuarantineLog() {
        return [...this.quarantineLog];
    }
    getQuarantineLogForUser(userId) {
        return this.quarantineLog.filter((r) => r.userId === userId);
    }
    isHashQuarantined(fileHash) {
        return this.quarantineLog.some((r) => r.fileHash === fileHash);
    }
    calculateHash(buffer) {
        return crypto.createHash('sha256').update(buffer).digest('hex');
    }
    async ensureQuarantineDirExists() {
        try {
            await fs.mkdir(this.QUARANTINE_DIR, { recursive: true, mode: 0o700 });
            this.logger.log(`Quarantine directory initialized: ${this.QUARANTINE_DIR}`);
        }
        catch (error) {
            this.logger.error(`Failed to create quarantine directory: ${error.message}`);
        }
    }
};
exports.FileQuarantineService = FileQuarantineService;
exports.FileQuarantineService = FileQuarantineService = FileQuarantineService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [])
], FileQuarantineService);
//# sourceMappingURL=file-quarantine.service.js.map