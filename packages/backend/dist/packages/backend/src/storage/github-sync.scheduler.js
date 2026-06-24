"use strict";
var GitHubSyncScheduler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GitHubSyncScheduler = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const child_process_1 = require("child_process");
const util_1 = require("util");
const storage_abstraction_service_1 = require("./storage-abstraction.service");
const safe_require_1 = require("../utils/safe-require");
const execAsync = (0, util_1.promisify)(child_process_1.exec);
let GitHubSyncScheduler = GitHubSyncScheduler_1 = class GitHubSyncScheduler {
    configService;
    storageAbstraction;
    logger = new common_1.Logger(GitHubSyncScheduler_1.name);
    constructor(configService, storageAbstraction) {
        this.configService = configService;
        this.storageAbstraction = storageAbstraction;
    }
    async syncFromGitHub() {
        const arvanAvailable = await this.storageAbstraction.isArvanAvailable();
        if (arvanAvailable) {
            this.logger.debug('[Path 2] Arvan is available — skipping GitHub sync');
            return;
        }
        const repoPath = this.configService.get('GITHUB_LOCAL_REPO_PATH');
        if (!repoPath) {
            this.logger.debug('[Path 2] GITHUB_LOCAL_REPO_PATH not configured — skipping');
            return;
        }
        this.logger.log('[Path 2] Running git pull for Instagram sync repo...');
        try {
            const { stdout, stderr } = await execAsync('git pull --ff-only', { cwd: repoPath });
            this.logger.log(`[Path 2] git pull result: ${stdout.trim() || stderr.trim()}`);
            if (stdout.includes('Already up to date')) {
                this.logger.debug('[Path 2] No new commits');
                return;
            }
            this.logger.log('[Path 2] Processing new files from git pull...');
            this.logger.log('[Path 2] GitHub sync complete');
        }
        catch (err) {
            this.logger.error('[Path 2] git pull failed', err);
        }
    }
    async triggerSync() {
        const systemStatus = await this.storageAbstraction.getSystemStatus();
        await this.syncFromGitHub();
        return { status: 'triggered', path: systemStatus.activePath };
    }
};
exports.GitHubSyncScheduler = GitHubSyncScheduler;
tslib_1.__decorate([
    (0, safe_require_1.Cron)('0 */6 * * *'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], GitHubSyncScheduler.prototype, "syncFromGitHub", null);
exports.GitHubSyncScheduler = GitHubSyncScheduler = GitHubSyncScheduler_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService,
        storage_abstraction_service_1.StorageAbstractionService])
], GitHubSyncScheduler);
//# sourceMappingURL=github-sync.scheduler.js.map