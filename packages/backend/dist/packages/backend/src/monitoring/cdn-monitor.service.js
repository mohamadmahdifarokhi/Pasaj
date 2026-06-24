"use strict";
var CdnMonitorService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CdnMonitorService = exports.CDN_MONITORING_KEYS = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const redis_1 = require("../redis");
const safe_require_1 = require("../utils/safe-require");
const safe_require_2 = require("../utils/safe-require");
exports.CDN_MONITORING_KEYS = {
    CDN_STATS: (provider, minuteBucket) => `metrics:cdn:${provider}:${minuteBucket}`,
    CDN_BANDWIDTH: (provider, hourBucket) => `metrics:cdn:bandwidth:${provider}:${hourBucket}`,
    CDN_CACHE_HIT_RATE: (provider) => `metrics:cdn:cache_hit_rate:${provider}`,
    CDN_ACTIVE_PROVIDERS: 'metrics:cdn:active_providers',
};
const CDN_METRICS_TTL_SECONDS = 90 * 24 * 60 * 60;
let CdnMonitorService = CdnMonitorService_1 = class CdnMonitorService {
    configService;
    redisService;
    logger = new common_1.Logger(CdnMonitorService_1.name);
    registry;
    cdnCacheHitRate;
    cdnRequestsTotal;
    cdnBandwidthBytesTotal;
    cdnBandwidthRate;
    cdnResponseTime;
    arvancloudConfig;
    bunnynetConfig;
    constructor(configService, redisService) {
        this.configService = configService;
        this.redisService = redisService;
        this.registry = new safe_require_2.promClient.Registry();
        this.arvancloudConfig = {
            apiKey: this.configService.get('cdn.arvancloud.apiKey') || '',
            endpoint: this.configService.get('cdn.arvancloud.endpoint') || '',
            publicUrl: this.configService.get('cdn.arvancloud.publicUrl') || '',
        };
        this.bunnynetConfig = {
            apiKey: this.configService.get('cdn.bunnynet.apiKey') || '',
            pullZoneId: this.configService.get('cdn.bunnynet.pullZoneId') || '',
        };
        this.cdnCacheHitRate = new safe_require_2.promClient.Gauge({
            name: 'cdn_cache_hit_rate',
            help: 'CDN cache hit rate (0 to 1)',
            labelNames: ['provider'],
            registers: [this.registry],
        });
        this.cdnRequestsTotal = new safe_require_2.promClient.Counter({
            name: 'cdn_requests_total',
            help: 'Total number of CDN requests',
            labelNames: ['provider', 'status'],
            registers: [this.registry],
        });
        this.cdnBandwidthBytesTotal = new safe_require_2.promClient.Counter({
            name: 'cdn_bandwidth_bytes_total',
            help: 'Total CDN bandwidth in bytes',
            labelNames: ['provider'],
            registers: [this.registry],
        });
        this.cdnBandwidthRate = new safe_require_2.promClient.Gauge({
            name: 'cdn_bandwidth_bytes_per_second',
            help: 'Current CDN bandwidth rate in bytes per second',
            labelNames: ['provider'],
            registers: [this.registry],
        });
        this.cdnResponseTime = new safe_require_2.promClient.Histogram({
            name: 'cdn_response_time_seconds',
            help: 'CDN response time in seconds',
            labelNames: ['provider'],
            buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
            registers: [this.registry],
        });
    }
    onModuleInit() {
        this.logger.log('CDN monitoring service initialized');
    }
    async collectCdnMetrics() {
        this.logger.debug('Collecting CDN metrics...');
        const providers = ['arvancloud', 'bunnynet'];
        for (const provider of providers) {
            try {
                const stats = await this.fetchProviderStats(provider);
                await this.recordCdnMetrics(stats);
            }
            catch (error) {
                this.logger.warn(`Failed to collect CDN metrics for ${provider}: ${error.message}`);
            }
        }
    }
    async fetchProviderStats(provider) {
        if (provider === 'arvancloud') {
            return this.fetchArvanCloudStats();
        }
        else if (provider === 'bunnynet') {
            return this.fetchBunnyNetStats();
        }
        throw new Error(`Unknown CDN provider: ${provider}`);
    }
    async fetchArvanCloudStats() {
        const now = new Date().toISOString();
        if (this.arvancloudConfig.apiKey && this.arvancloudConfig.endpoint) {
            try {
                const stats = await this.callArvanCloudAnalytics();
                return {
                    provider: 'arvancloud',
                    timestamp: now,
                    ...stats,
                };
            }
            catch (error) {
                this.logger.debug(`ArvanCloud analytics API unavailable, using cached/default values: ${error.message}`);
            }
        }
        return {
            provider: 'arvancloud',
            timestamp: now,
            cacheHitRate: 0,
            cacheMissRate: 0,
            requestsTotal: 0,
            requestsHit: 0,
            requestsMiss: 0,
            bandwidthBytes: 0,
        };
    }
    async fetchBunnyNetStats() {
        const now = new Date().toISOString();
        if (this.bunnynetConfig.apiKey && this.bunnynetConfig.pullZoneId) {
            try {
                const stats = await this.callBunnyNetStatistics();
                return {
                    provider: 'bunnynet',
                    timestamp: now,
                    ...stats,
                };
            }
            catch (error) {
                this.logger.debug(`Bunny.net statistics API unavailable, using cached/default values: ${error.message}`);
            }
        }
        return {
            provider: 'bunnynet',
            timestamp: now,
            cacheHitRate: 0,
            cacheMissRate: 0,
            requestsTotal: 0,
            requestsHit: 0,
            requestsMiss: 0,
            bandwidthBytes: 0,
        };
    }
    async callArvanCloudAnalytics() {
        const { apiKey, endpoint } = this.arvancloudConfig;
        const url = `${endpoint}/reports/statistics`;
        const response = await this.httpGet(url, {
            Authorization: `Bearer ${apiKey}`,
        });
        const data = JSON.parse(response);
        const requestsHit = data.cache_hit || 0;
        const requestsMiss = data.cache_miss || 0;
        const requestsTotal = requestsHit + requestsMiss;
        const cacheHitRate = requestsTotal > 0 ? requestsHit / requestsTotal : 0;
        return {
            cacheHitRate,
            cacheMissRate: 1 - cacheHitRate,
            requestsTotal,
            requestsHit,
            requestsMiss,
            bandwidthBytes: data.bandwidth || 0,
        };
    }
    async callBunnyNetStatistics() {
        const { apiKey, pullZoneId } = this.bunnynetConfig;
        const url = `https://api.bunny.net/pullzone/${pullZoneId}/statistics`;
        const response = await this.httpGet(url, {
            AccessKey: apiKey,
            Accept: 'application/json',
        });
        const data = JSON.parse(response);
        const requestsHit = data.CacheHitCount || 0;
        const requestsMiss = data.CacheMissCount || 0;
        const requestsTotal = requestsHit + requestsMiss;
        const cacheHitRate = requestsTotal > 0 ? requestsHit / requestsTotal : 0;
        return {
            cacheHitRate,
            cacheMissRate: 1 - cacheHitRate,
            requestsTotal,
            requestsHit,
            requestsMiss,
            bandwidthBytes: data.BandwidthUsed || 0,
        };
    }
    async recordCdnMetrics(snapshot) {
        const { provider, cacheHitRate, requestsHit, requestsMiss, bandwidthBytes } = snapshot;
        this.cdnCacheHitRate.set({ provider }, cacheHitRate);
        if (requestsHit > 0) {
            this.cdnRequestsTotal.inc({ provider, status: 'hit' }, requestsHit);
        }
        if (requestsMiss > 0) {
            this.cdnRequestsTotal.inc({ provider, status: 'miss' }, requestsMiss);
        }
        if (bandwidthBytes > 0) {
            this.cdnBandwidthBytesTotal.inc({ provider }, bandwidthBytes);
        }
        await this.storeCdnMetricsInRedis(snapshot);
    }
    async storeCdnMetricsInRedis(snapshot) {
        if (!this.redisService.isReady()) {
            return;
        }
        try {
            const client = this.redisService.getClient();
            const minuteBucket = this.getMinuteBucket(new Date(snapshot.timestamp));
            const hourBucket = this.getHourBucket(new Date(snapshot.timestamp));
            const { provider } = snapshot;
            const pipeline = client.pipeline();
            const statsKey = exports.CDN_MONITORING_KEYS.CDN_STATS(provider, minuteBucket);
            pipeline.hset(statsKey, {
                cache_hit_rate: String(snapshot.cacheHitRate),
                requests_total: String(snapshot.requestsTotal),
                requests_hit: String(snapshot.requestsHit),
                requests_miss: String(snapshot.requestsMiss),
                bandwidth_bytes: String(snapshot.bandwidthBytes),
                timestamp: snapshot.timestamp,
            });
            pipeline.expire(statsKey, CDN_METRICS_TTL_SECONDS);
            const bandwidthKey = exports.CDN_MONITORING_KEYS.CDN_BANDWIDTH(provider, hourBucket);
            pipeline.hincrbyfloat(bandwidthKey, 'total_bytes', snapshot.bandwidthBytes);
            pipeline.hincrbyfloat(bandwidthKey, 'sample_count', 1);
            pipeline.expire(bandwidthKey, CDN_METRICS_TTL_SECONDS);
            const hitRateKey = exports.CDN_MONITORING_KEYS.CDN_CACHE_HIT_RATE(provider);
            pipeline.set(hitRateKey, String(snapshot.cacheHitRate));
            pipeline.expire(hitRateKey, CDN_METRICS_TTL_SECONDS);
            pipeline.zadd(exports.CDN_MONITORING_KEYS.CDN_ACTIVE_PROVIDERS, Date.now(), provider);
            await pipeline.exec();
        }
        catch (error) {
            this.logger.error(`Failed to store CDN metrics in Redis: ${error.message}`);
        }
    }
    async recordCdnRequest(provider, cacheStatus, responseTimeMs, bytesTransferred) {
        this.cdnRequestsTotal.inc({ provider, status: cacheStatus });
        this.cdnBandwidthBytesTotal.inc({ provider }, bytesTransferred);
        this.cdnResponseTime.observe({ provider }, responseTimeMs / 1000);
    }
    async getCdnStats(provider) {
        const providers = provider ? [provider] : ['arvancloud', 'bunnynet'];
        const results = [];
        for (const p of providers) {
            try {
                const stats = await this.fetchProviderStats(p);
                results.push(stats);
            }
            catch (error) {
                this.logger.warn(`Failed to get CDN stats for ${p}: ${error.message}`);
            }
        }
        return results;
    }
    async getCdnHistory(provider, fromMinutes = 60) {
        if (!this.redisService.isReady()) {
            return [];
        }
        try {
            const client = this.redisService.getClient();
            const now = new Date();
            const results = [];
            for (let i = 0; i < fromMinutes; i++) {
                const d = new Date(now.getTime() - i * 60 * 1000);
                const bucket = this.getMinuteBucket(d);
                const statsKey = exports.CDN_MONITORING_KEYS.CDN_STATS(provider, bucket);
                const stats = await client.hgetall(statsKey);
                if (stats && Object.keys(stats).length > 0) {
                    results.push({
                        minuteBucket: bucket,
                        cacheHitRate: parseFloat(stats['cache_hit_rate'] || '0'),
                        requestsTotal: parseInt(stats['requests_total'] || '0', 10),
                        bandwidthBytes: parseInt(stats['bandwidth_bytes'] || '0', 10),
                    });
                }
            }
            return results.sort((a, b) => a.minuteBucket.localeCompare(b.minuteBucket));
        }
        catch (error) {
            this.logger.error(`Failed to get CDN history: ${error.message}`);
            return [];
        }
    }
    async getBandwidthSummary(provider, fromHours = 24) {
        if (!this.redisService.isReady()) {
            return { totalBytes: 0, averageBytesPerHour: 0, hourlyBreakdown: [] };
        }
        try {
            const client = this.redisService.getClient();
            const now = new Date();
            let totalBytes = 0;
            const hourlyBreakdown = [];
            for (let i = 0; i < fromHours; i++) {
                const d = new Date(now.getTime() - i * 60 * 60 * 1000);
                const hourBucket = this.getHourBucket(d);
                const bandwidthKey = exports.CDN_MONITORING_KEYS.CDN_BANDWIDTH(provider, hourBucket);
                const data = await client.hgetall(bandwidthKey);
                if (data && data['total_bytes']) {
                    const bytes = parseFloat(data['total_bytes']);
                    totalBytes += bytes;
                    hourlyBreakdown.push({ hourBucket, bytes });
                }
            }
            return {
                totalBytes,
                averageBytesPerHour: fromHours > 0 ? totalBytes / fromHours : 0,
                hourlyBreakdown: hourlyBreakdown.sort((a, b) => a.hourBucket.localeCompare(b.hourBucket)),
            };
        }
        catch (error) {
            this.logger.error(`Failed to get bandwidth summary: ${error.message}`);
            return { totalBytes: 0, averageBytesPerHour: 0, hourlyBreakdown: [] };
        }
    }
    async getMetrics() {
        return this.registry.metrics();
    }
    getContentType() {
        return this.registry.contentType;
    }
    resetMetrics() {
        this.registry.resetMetrics();
    }
    getMinuteBucket(timestamp = new Date()) {
        return timestamp.toISOString().slice(0, 16);
    }
    getHourBucket(timestamp = new Date()) {
        return timestamp.toISOString().slice(0, 13);
    }
    httpGet(url, headers) {
        return new Promise((resolve, reject) => {
            const urlObj = new URL(url);
            const isHttps = urlObj.protocol === 'https:';
            const httpModule = isHttps ? require('https') : require('http');
            const req = httpModule.get(url, { headers }, (res) => {
                let body = '';
                res.on('data', (chunk) => (body += chunk));
                res.on('end', () => {
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        resolve(body);
                    }
                    else {
                        reject(new Error(`HTTP ${res.statusCode}: ${body}`));
                    }
                });
            });
            req.on('error', reject);
            req.setTimeout(10000, () => {
                req.destroy();
                reject(new Error('Request timeout'));
            });
        });
    }
};
exports.CdnMonitorService = CdnMonitorService;
tslib_1.__decorate([
    (0, safe_require_1.Cron)(safe_require_1.CronExpression.EVERY_MINUTE),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], CdnMonitorService.prototype, "collectCdnMetrics", null);
exports.CdnMonitorService = CdnMonitorService = CdnMonitorService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService,
        redis_1.RedisService])
], CdnMonitorService);
//# sourceMappingURL=cdn-monitor.service.js.map