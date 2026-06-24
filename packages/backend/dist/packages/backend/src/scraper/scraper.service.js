"use strict";
var ScraperService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScraperService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const crypto = tslib_1.__importStar(require("crypto"));
const bunnynet_service_1 = require("./bunnynet.service");
const server_communication_service_1 = require("./server-communication.service");
const instagram_import_scraper_service_1 = require("./instagram-import-scraper.service");
let ScraperService = ScraperService_1 = class ScraperService {
    bunnyNetService;
    serverCommunicationService;
    configService;
    instagramImportScraper;
    logger = new common_1.Logger(ScraperService_1.name);
    maxRequestsPerHour = 200;
    requestCounts = new Map();
    constructor(bunnyNetService, serverCommunicationService, configService, instagramImportScraper) {
        this.bunnyNetService = bunnyNetService;
        this.serverCommunicationService = serverCommunicationService;
        this.configService = configService;
        this.instagramImportScraper = instagramImportScraper;
    }
    async processReplicationJob(job) {
        this.logger.log(`Processing replication job for content ${job.contentId}`);
        try {
            const fileName = this.extractFileName(job.fileUrl, job.fileName);
            const uploadResult = await this.bunnyNetService.downloadAndUpload(job.fileUrl, fileName, job.contentType, 'replicated');
            const checksumVerified = uploadResult.checksumSha256.toLowerCase() ===
                job.checksumSha256.toLowerCase();
            if (!checksumVerified) {
                this.logger.warn(`Checksum mismatch for content ${job.contentId}: ` +
                    `expected ${job.checksumSha256}, got ${uploadResult.checksumSha256}`);
            }
            const result = {
                success: true,
                contentId: job.contentId,
                bunnyNetUrl: uploadResult.cdnUrl,
                checksumVerified,
            };
            await this.serverCommunicationService.notifyReplicationComplete(result);
            this.logger.log(`Replication job completed for content ${job.contentId}: ${uploadResult.cdnUrl}`);
            return result;
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.logger.error(`Replication job failed for content ${job.contentId}: ${errorMessage}`);
            const result = {
                success: false,
                contentId: job.contentId,
                checksumVerified: false,
                error: errorMessage,
            };
            await this.serverCommunicationService.notifyReplicationComplete(result);
            return result;
        }
    }
    async scrapeAndProcessInstagramAccount(job) {
        this.logger.log(`Scraping Instagram account @${job.sourceUsername} for import job ${job.id}`);
        const scrapeResult = await this.instagramImportScraper.scrapeAccount(job.sourceUsername, {
            contentTypes: job.options.contentTypes,
            dateRange: job.options.dateRange,
            maxItems: job.options.maxItems,
            includeCarousels: job.options.includeCarousels,
        });
        const allMedia = [
            ...scrapeResult.posts,
            ...scrapeResult.reels,
            ...scrapeResult.stories,
        ];
        await this.serverCommunicationService.updateImportJobProgress(job.id, {
            completed: 0,
            failed: 0,
            currentItem: undefined,
        });
        const processedItems = [];
        let completed = 0;
        let failed = 0;
        for (const media of allMedia) {
            if (!this.checkRateLimit(job.sourceUsername)) {
                this.logger.warn(`Rate limit reached for @${job.sourceUsername}, pausing...`);
                await this.sleep(60000);
            }
            try {
                const primaryUrl = media.mediaUrls[0];
                if (!primaryUrl) {
                    failed++;
                    continue;
                }
                const fileName = this.extractFileName(primaryUrl, `${media.sourceId}`);
                const contentType = this.detectContentType(primaryUrl);
                const uploadResult = await this.bunnyNetService.downloadAndUpload(primaryUrl, fileName, contentType, `imports/${job.sourceUsername}`);
                processedItems.push({
                    sourceId: media.sourceId,
                    sourceUrl: media.sourceUrl,
                    status: 'completed',
                    bunnyNetUrl: uploadResult.cdnUrl,
                    checksumSha256: uploadResult.checksumSha256,
                });
                completed++;
                if ((completed + failed) % 10 === 0) {
                    await this.serverCommunicationService.updateImportJobProgress(job.id, {
                        completed,
                        failed,
                        currentItem: media.sourceId,
                    });
                }
            }
            catch (error) {
                failed++;
                processedItems.push({
                    sourceId: media.sourceId,
                    sourceUrl: media.sourceUrl,
                    status: 'failed',
                    error: error instanceof Error ? error.message : String(error),
                });
                this.logger.error(`Failed to process media ${media.sourceId}: ${error instanceof Error ? error.message : String(error)}`);
            }
        }
        if (scrapeResult.errors.length > 0) {
            this.logger.warn(`Scraping errors for @${job.sourceUsername}: ${scrapeResult.errors.join('; ')}`);
        }
        await this.serverCommunicationService.completeImportJob(job.id, {
            total: allMedia.length,
            completed,
            failed,
        });
        this.logger.log(`Instagram import job ${job.id} completed: ${completed} succeeded, ${failed} failed`);
    }
    async processImportJob(job) {
        this.logger.log(`Processing import job ${job.id} for @${job.sourceUsername}`);
        const processedItems = [];
        let completed = 0;
        let failed = 0;
        for (const item of job.items) {
            if (!this.checkRateLimit(job.sourceUsername)) {
                this.logger.warn(`Rate limit reached for @${job.sourceUsername}, pausing...`);
                await this.sleep(60000);
            }
            try {
                const processedItem = await this.processImportItem(item, job.sourceUsername);
                processedItems.push(processedItem);
                if (processedItem.status === 'completed') {
                    completed++;
                }
                else {
                    failed++;
                }
                if ((completed + failed) % 10 === 0) {
                    await this.serverCommunicationService.updateImportJobProgress(job.id, {
                        completed,
                        failed,
                        currentItem: item.sourceId,
                    });
                }
            }
            catch (error) {
                failed++;
                this.logger.error(`Failed to process import item ${item.sourceId}: ${error instanceof Error ? error.message : String(error)}`);
            }
        }
        await this.serverCommunicationService.completeImportJob(job.id, {
            total: job.items.length,
            completed,
            failed,
        });
        this.logger.log(`Import job ${job.id} completed: ${completed} succeeded, ${failed} failed`);
    }
    async processImportItem(item, sourceUsername) {
        this.logger.debug(`Processing import item ${item.sourceId}`);
        try {
            const fileName = this.extractFileName(item.sourceUrl, item.sourceId);
            const contentType = this.detectContentType(item.sourceUrl);
            const uploadResult = await this.bunnyNetService.downloadAndUpload(item.sourceUrl, fileName, contentType, `imports/${sourceUsername}`);
            return {
                ...item,
                status: 'completed',
                bunnyNetUrl: uploadResult.cdnUrl,
                checksumSha256: uploadResult.checksumSha256,
            };
        }
        catch (error) {
            return {
                ...item,
                status: 'failed',
                error: error instanceof Error ? error.message : String(error),
            };
        }
    }
    async replicateContentFromIran(payload) {
        this.logger.log(`Replicating content ${payload.contentId} from Iran server to Bunny.net`);
        try {
            const fileName = this.extractFileName(payload.bunnyNetUrl, `${payload.contentId}.${this.getExtensionFromUrl(payload.bunnyNetUrl)}`);
            const uploadResult = await this.bunnyNetService.downloadAndUpload(payload.bunnyNetUrl, fileName, this.detectContentType(payload.bunnyNetUrl), 'replicated');
            const checksumVerified = uploadResult.checksumSha256.toLowerCase() ===
                payload.checksumSha256.toLowerCase();
            if (!checksumVerified) {
                this.logger.warn(`Checksum mismatch during replication of content ${payload.contentId}`);
            }
            this.logger.log(`Content ${payload.contentId} replicated to Bunny.net: ${uploadResult.cdnUrl}`);
            return checksumVerified;
        }
        catch (error) {
            this.logger.error(`Failed to replicate content ${payload.contentId}: ${error instanceof Error ? error.message : String(error)}`);
            return false;
        }
    }
    async pollAndProcessJobs() {
        this.logger.debug('Polling Iran server for pending replication jobs');
        const isIranAvailable = await this.serverCommunicationService.isIranServerAvailable();
        if (!isIranAvailable) {
            this.logger.warn('Iran server is not available, skipping job poll');
            return;
        }
        const jobs = await this.serverCommunicationService.fetchPendingJobs();
        if (jobs.length === 0) {
            this.logger.debug('No pending replication jobs');
            return;
        }
        this.logger.log(`Found ${jobs.length} pending replication jobs`);
        const sortedJobs = jobs.sort((a, b) => {
            const priorityOrder = { high: 0, normal: 1, low: 2 };
            return priorityOrder[a.priority] - priorityOrder[b.priority];
        });
        for (const job of sortedJobs) {
            await this.processReplicationJob(job);
        }
    }
    calculateChecksum(buffer) {
        return crypto.createHash('sha256').update(buffer).digest('hex');
    }
    checkRateLimit(accountId) {
        const now = new Date();
        const entry = this.requestCounts.get(accountId);
        if (!entry || entry.resetAt <= now) {
            this.requestCounts.set(accountId, {
                count: 1,
                resetAt: new Date(now.getTime() + 3600000),
            });
            return true;
        }
        if (entry.count >= this.maxRequestsPerHour) {
            return false;
        }
        entry.count++;
        return true;
    }
    extractFileName(url, fallback) {
        try {
            const urlObj = new URL(url);
            const pathParts = urlObj.pathname.split('/');
            const lastPart = pathParts[pathParts.length - 1];
            if (lastPart && lastPart.includes('.')) {
                return lastPart;
            }
        }
        catch {
        }
        return fallback;
    }
    getExtensionFromUrl(url) {
        try {
            const urlObj = new URL(url);
            const pathParts = urlObj.pathname.split('.');
            if (pathParts.length > 1) {
                return pathParts[pathParts.length - 1].split('?')[0];
            }
        }
        catch {
        }
        return 'bin';
    }
    detectContentType(url) {
        const ext = this.getExtensionFromUrl(url).toLowerCase();
        const mimeTypes = {
            mp4: 'video/mp4',
            mov: 'video/quicktime',
            avi: 'video/x-msvideo',
            webm: 'video/webm',
            jpg: 'image/jpeg',
            jpeg: 'image/jpeg',
            png: 'image/png',
            webp: 'image/webp',
            gif: 'image/gif',
            hevc: 'video/hevc',
        };
        return mimeTypes[ext] || 'application/octet-stream';
    }
    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
};
exports.ScraperService = ScraperService;
exports.ScraperService = ScraperService = ScraperService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [bunnynet_service_1.BunnyNetService,
        server_communication_service_1.ServerCommunicationService,
        config_1.ConfigService,
        instagram_import_scraper_service_1.InstagramImportScraperService])
], ScraperService);
//# sourceMappingURL=scraper.service.js.map