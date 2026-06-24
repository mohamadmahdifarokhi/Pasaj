"use strict";
var ForeignServerScheduler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ForeignServerScheduler = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const scraper_service_1 = require("./scraper.service");
const server_communication_service_1 = require("./server-communication.service");
const safe_require_1 = require("../utils/safe-require");
let ForeignServerScheduler = ForeignServerScheduler_1 = class ForeignServerScheduler {
    scraperService;
    serverCommunicationService;
    configService;
    logger = new common_1.Logger(ForeignServerScheduler_1.name);
    isProcessing = false;
    constructor(scraperService, serverCommunicationService, configService) {
        this.scraperService = scraperService;
        this.serverCommunicationService = serverCommunicationService;
        this.configService = configService;
    }
    async onModuleInit() {
        this.logger.log('Foreign server scheduler initialized');
        this.logger.log(`Iran server URL: ${this.configService.get('IRAN_SERVER_URL') || 'not configured'}`);
        this.logger.log(`Bunny.net region: ${this.configService.get('BUNNYNET_REGION') || 'de'}`);
        await this.checkIranServerHealth();
    }
    async pollReplicationJobs() {
        if (this.isProcessing) {
            this.logger.debug('Already processing jobs, skipping poll cycle');
            return;
        }
        this.isProcessing = true;
        try {
            await this.scraperService.pollAndProcessJobs();
        }
        catch (error) {
            this.logger.error(`Error during job polling: ${error instanceof Error ? error.message : String(error)}`);
        }
        finally {
            this.isProcessing = false;
        }
    }
    async checkIranServerHealth() {
        try {
            const health = await this.serverCommunicationService.checkIranServerHealth();
            if (!health.isHealthy) {
                this.logger.warn(`Iran server health check failed: ${health.error || 'unknown error'}`);
            }
            else {
                this.logger.debug(`Iran server healthy (response time: ${health.responseTimeMs}ms)`);
            }
        }
        catch (error) {
            this.logger.error(`Health check error: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
};
exports.ForeignServerScheduler = ForeignServerScheduler;
tslib_1.__decorate([
    (0, safe_require_1.Cron)(safe_require_1.CronExpression.EVERY_30_SECONDS),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], ForeignServerScheduler.prototype, "pollReplicationJobs", null);
tslib_1.__decorate([
    (0, safe_require_1.Cron)(safe_require_1.CronExpression.EVERY_30_SECONDS),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], ForeignServerScheduler.prototype, "checkIranServerHealth", null);
exports.ForeignServerScheduler = ForeignServerScheduler = ForeignServerScheduler_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [scraper_service_1.ScraperService,
        server_communication_service_1.ServerCommunicationService,
        config_1.ConfigService])
], ForeignServerScheduler);
//# sourceMappingURL=foreign-server.scheduler.js.map