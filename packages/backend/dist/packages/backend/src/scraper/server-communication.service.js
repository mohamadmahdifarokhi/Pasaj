"use strict";
var ServerCommunicationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ServerCommunicationService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const axios_1 = tslib_1.__importStar(require("axios"));
let ServerCommunicationService = ServerCommunicationService_1 = class ServerCommunicationService {
    configService;
    logger = new common_1.Logger(ServerCommunicationService_1.name);
    iranClient;
    foreignClient;
    iranServerUrl;
    foreignServerUrl;
    iranApiKey;
    foreignApiKey;
    constructor(configService) {
        this.configService = configService;
        this.iranServerUrl =
            this.configService.get('IRAN_SERVER_URL') || 'http://localhost:3001';
        this.foreignServerUrl =
            this.configService.get('FOREIGN_SERVER_URL') || 'http://localhost:3002';
        this.iranApiKey =
            this.configService.get('IRAN_SERVER_API_KEY') || '';
        this.foreignApiKey =
            this.configService.get('FOREIGN_SERVER_API_KEY') || '';
        this.iranClient = this.createHttpClient(this.iranServerUrl, this.iranApiKey);
        this.foreignClient = this.createHttpClient(this.foreignServerUrl, this.foreignApiKey);
    }
    async checkIranServerHealth() {
        return this.checkServerHealth('iran', this.iranClient);
    }
    async checkForeignServerHealth() {
        return this.checkServerHealth('foreign', this.foreignClient);
    }
    async syncContentToIran(payload) {
        try {
            this.logger.log(`Syncing content ${payload.contentId} to Iran server`);
            await this.iranClient.post('/api/internal/content/sync', payload);
            this.logger.log(`Content ${payload.contentId} synced to Iran server successfully`);
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to sync content ${payload.contentId} to Iran server: ${this.getErrorMessage(error)}`);
            return false;
        }
    }
    async syncContentToForeign(payload) {
        try {
            this.logger.log(`Syncing content ${payload.contentId} to foreign server`);
            await this.foreignClient.post('/api/internal/content/sync', payload);
            this.logger.log(`Content ${payload.contentId} synced to foreign server successfully`);
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to sync content ${payload.contentId} to foreign server: ${this.getErrorMessage(error)}`);
            return false;
        }
    }
    async dispatchReplicationJob(job) {
        try {
            this.logger.log(`Dispatching replication job for content ${job.contentId} to foreign server`);
            await this.foreignClient.post('/api/internal/replication/jobs', job);
            this.logger.log(`Replication job for content ${job.contentId} dispatched successfully`);
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to dispatch replication job for content ${job.contentId}: ${this.getErrorMessage(error)}`);
            return false;
        }
    }
    async notifyReplicationComplete(result) {
        try {
            this.logger.log(`Notifying Iran server of replication completion for content ${result.contentId}`);
            await this.iranClient.post('/api/internal/replication/complete', result);
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to notify Iran server of replication completion: ${this.getErrorMessage(error)}`);
            return false;
        }
    }
    async fetchPendingJobs() {
        try {
            const response = await this.iranClient.get('/api/internal/replication/jobs/pending');
            return response.data || [];
        }
        catch (error) {
            this.logger.error(`Failed to fetch pending replication jobs: ${this.getErrorMessage(error)}`);
            return [];
        }
    }
    async updateImportJobProgress(jobId, progress) {
        try {
            await this.iranClient.patch(`/api/internal/import-jobs/${jobId}/progress`, progress);
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to update import job progress for ${jobId}: ${this.getErrorMessage(error)}`);
            return false;
        }
    }
    async completeImportJob(jobId, summary) {
        try {
            await this.iranClient.post(`/api/internal/import-jobs/${jobId}/complete`, summary);
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to complete import job ${jobId}: ${this.getErrorMessage(error)}`);
            return false;
        }
    }
    async failImportJob(jobId, error) {
        try {
            await this.iranClient.post(`/api/internal/import-jobs/${jobId}/fail`, { error });
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to mark import job ${jobId} as failed: ${this.getErrorMessage(error)}`);
            return false;
        }
    }
    async dispatchInstagramImportJob(payload) {
        try {
            this.logger.log(`Dispatching Instagram import job ${payload.jobId} for @${payload.sourceUsername} to foreign server`);
            await this.foreignClient.post('/api/internal/import-jobs/instagram', payload);
            this.logger.log(`Instagram import job ${payload.jobId} dispatched to foreign server`);
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to dispatch Instagram import job ${payload.jobId}: ${this.getErrorMessage(error)}`);
            return false;
        }
    }
    async isForeignServerAvailable() {
        const health = await this.checkForeignServerHealth();
        return health.isHealthy;
    }
    async isIranServerAvailable() {
        const health = await this.checkIranServerHealth();
        return health.isHealthy;
    }
    createHttpClient(baseUrl, apiKey) {
        const client = axios_1.default.create({
            baseURL: baseUrl,
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json',
                'X-Internal-API-Key': apiKey,
                'X-Server-Role': 'internal',
            },
        });
        client.interceptors.request.use((config) => {
            this.logger.debug(`→ ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
            return config;
        }, (error) => {
            this.logger.error(`Request error: ${error.message}`);
            return Promise.reject(error);
        });
        client.interceptors.response.use((response) => {
            this.logger.debug(`← ${response.status} ${response.config.url}`);
            return response;
        }, (error) => {
            const status = error.response?.status;
            const url = error.config?.url;
            this.logger.error(`← ${status || 'ERR'} ${url}: ${error.message}`);
            return Promise.reject(error);
        });
        return client;
    }
    async checkServerHealth(server, client) {
        const startTime = Date.now();
        try {
            await client.get('/api/health', { timeout: 5000 });
            const responseTimeMs = Date.now() - startTime;
            return {
                server,
                isHealthy: true,
                lastCheckedAt: new Date(),
                responseTimeMs,
            };
        }
        catch (error) {
            return {
                server,
                isHealthy: false,
                lastCheckedAt: new Date(),
                error: this.getErrorMessage(error),
            };
        }
    }
    getErrorMessage(error) {
        if (error instanceof axios_1.AxiosError) {
            return error.response
                ? `HTTP ${error.response.status}: ${JSON.stringify(error.response.data)}`
                : error.message;
        }
        if (error instanceof Error) {
            return error.message;
        }
        return String(error);
    }
};
exports.ServerCommunicationService = ServerCommunicationService;
exports.ServerCommunicationService = ServerCommunicationService = ServerCommunicationService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], ServerCommunicationService);
//# sourceMappingURL=server-communication.service.js.map