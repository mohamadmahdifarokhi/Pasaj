"use strict";
var StorageAbstractionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorageAbstractionService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const axios_1 = tslib_1.__importDefault(require("axios"));
const fs = tslib_1.__importStar(require("fs"));
const path = tslib_1.__importStar(require("path"));
let StorageAbstractionService = StorageAbstractionService_1 = class StorageAbstractionService {
    configService;
    logger = new common_1.Logger(StorageAbstractionService_1.name);
    constructor(configService) {
        this.configService = configService;
    }
    async getPosts(userId, limit = 20) {
        if (await this.isArvanAvailable()) {
            this.logger.log(`[Path 1] Fetching posts from Arvan for user ${userId}`);
            return this.fetchFromArvan(userId, limit);
        }
        if (await this.isGithubAvailable()) {
            this.logger.log(`[Path 2] Fetching posts from GitHub local for user ${userId}`);
            return this.fetchFromGithubLocal(userId, limit);
        }
        this.logger.warn(`[Path 3] Both Arvan and GitHub unavailable — using manual uploads for user ${userId}`);
        return this.fetchFromManualUpload(userId, limit);
    }
    async isArvanAvailable() {
        const endpoint = this.configService.get('ARVAN_ENDPOINT');
        if (!endpoint)
            return false;
        try {
            await axios_1.default.get(`${endpoint}/health`, { timeout: 3000 });
            return true;
        }
        catch {
            this.logger.warn('Arvan health check failed — switching to fallback');
            return false;
        }
    }
    async fetchFromArvan(userId, limit) {
        return [];
    }
    async isGithubAvailable() {
        const repoPath = this.configService.get('GITHUB_LOCAL_REPO_PATH');
        if (!repoPath)
            return false;
        try {
            return fs.existsSync(repoPath);
        }
        catch {
            return false;
        }
    }
    async fetchFromGithubLocal(userId, limit) {
        const repoPath = this.configService.get('GITHUB_LOCAL_REPO_PATH', '/data/instagram-sync');
        const manifestPath = path.join(repoPath, userId, 'manifest.json');
        if (!fs.existsSync(manifestPath)) {
            this.logger.warn(`No manifest found at ${manifestPath}`);
            return [];
        }
        try {
            const raw = fs.readFileSync(manifestPath, 'utf-8');
            const manifest = JSON.parse(raw);
            return manifest.slice(0, limit).map((item) => ({
                id: item.id,
                source: 'github',
                mediaUrl: path.join(repoPath, userId, item.filename),
                thumbnailUrl: item.thumbnail ? path.join(repoPath, userId, item.thumbnail) : undefined,
                caption: item.caption,
                instagramId: item.instagramId,
                fileSizeBytes: item.fileSizeBytes,
                createdAt: new Date(item.createdAt),
            }));
        }
        catch (err) {
            this.logger.error('Failed to read GitHub local manifest', err);
            return [];
        }
    }
    async processGithubPullResults(userId) {
        const posts = await this.fetchFromGithubLocal(userId, 1000);
        let processed = 0;
        let errors = 0;
        for (const post of posts) {
            try {
                const repoPath = this.configService.get('GITHUB_LOCAL_REPO_PATH', '/data/instagram-sync');
                const processedPath = path.join(repoPath, userId, '.processed');
                const processedIds = fs.existsSync(processedPath)
                    ? new Set(fs.readFileSync(processedPath, 'utf-8').split('\n'))
                    : new Set();
                if (!processedIds.has(post.id)) {
                    processedIds.add(post.id);
                    fs.writeFileSync(processedPath, Array.from(processedIds).join('\n'));
                    processed++;
                }
            }
            catch {
                errors++;
            }
        }
        return { processed, errors };
    }
    async fetchFromManualUpload(userId, limit) {
        return [];
    }
    async getSystemStatus() {
        const arvanAvailable = await this.isArvanAvailable();
        const githubAvailable = await this.isGithubAvailable();
        if (arvanAvailable) {
            return { activePath: 1, arvanAvailable, githubAvailable, description: 'مسیر اصلی (آروان) فعال است' };
        }
        if (githubAvailable) {
            return { activePath: 2, arvanAvailable, githubAvailable, description: 'مسیر پشتیبان (گیت‌هاب) فعال است' };
        }
        return { activePath: 3, arvanAvailable, githubAvailable, description: 'مسیر اضطراری (آپلود دستی) فعال است' };
    }
};
exports.StorageAbstractionService = StorageAbstractionService;
exports.StorageAbstractionService = StorageAbstractionService = StorageAbstractionService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], StorageAbstractionService);
//# sourceMappingURL=storage-abstraction.service.js.map