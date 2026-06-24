"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ForeignServerHealthController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const server_communication_service_1 = require("./server-communication.service");
let ForeignServerHealthController = class ForeignServerHealthController {
    configService;
    serverCommunicationService;
    constructor(configService, serverCommunicationService) {
        this.configService = configService;
        this.serverCommunicationService = serverCommunicationService;
    }
    getHealth() {
        return {
            status: 'ok',
            server: 'foreign',
            role: 'scraper',
            region: this.configService.get('SERVER_REGION') || 'eu',
            timestamp: new Date().toISOString(),
            version: this.configService.get('APP_VERSION') || '1.0.0',
        };
    }
    async getDetailedHealth() {
        const iranHealth = await this.serverCommunicationService.checkIranServerHealth();
        return {
            status: iranHealth.isHealthy ? 'ok' : 'degraded',
            server: 'foreign',
            role: 'scraper',
            region: this.configService.get('SERVER_REGION') || 'eu',
            timestamp: new Date().toISOString(),
            connections: {
                iranServer: {
                    healthy: iranHealth.isHealthy,
                    responseTimeMs: iranHealth.responseTimeMs,
                    error: iranHealth.error,
                },
                bunnyNet: {
                    configured: Boolean(this.configService.get('BUNNYNET_API_KEY')),
                },
            },
            config: {
                iranServerUrl: this.maskUrl(this.configService.get('IRAN_SERVER_URL') || ''),
                bunnyNetRegion: this.configService.get('BUNNYNET_REGION') || 'de',
                bunnyNetStorageZone: this.configService.get('BUNNYNET_STORAGE_ZONE') || '',
            },
        };
    }
    maskUrl(url) {
        if (!url)
            return 'not configured';
        try {
            const parsed = new URL(url);
            return `${parsed.protocol}//${parsed.hostname}:${parsed.port || '443'}`;
        }
        catch {
            return 'invalid url';
        }
    }
};
exports.ForeignServerHealthController = ForeignServerHealthController;
tslib_1.__decorate([
    (0, common_1.Get)('health'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Object)
], ForeignServerHealthController.prototype, "getHealth", null);
tslib_1.__decorate([
    (0, common_1.Get)('health/detailed'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], ForeignServerHealthController.prototype, "getDetailedHealth", null);
exports.ForeignServerHealthController = ForeignServerHealthController = tslib_1.__decorate([
    (0, common_1.Controller)('api'),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService,
        server_communication_service_1.ServerCommunicationService])
], ForeignServerHealthController);
//# sourceMappingURL=foreign-server-health.controller.js.map