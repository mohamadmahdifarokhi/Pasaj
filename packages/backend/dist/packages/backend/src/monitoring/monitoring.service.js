"use strict";
var MonitoringService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MonitoringService = exports.SLOW_REQUEST_THRESHOLD_MS = exports.MONITORING_KEYS = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const redis_1 = require("../redis");
exports.MONITORING_KEYS = {
    RESPONSE_TIMES: (endpoint, minuteBucket) => `metrics:response_times:${endpoint}:${minuteBucket}`,
    ENDPOINT_STATS: (endpoint, minuteBucket) => `metrics:stats:${endpoint}:${minuteBucket}`,
    ACTIVE_ENDPOINTS: 'metrics:active_endpoints',
    ERROR_COUNT: (endpoint, minuteBucket) => `metrics:errors:${endpoint}:${minuteBucket}`,
};
const METRICS_TTL_SECONDS = 90 * 24 * 60 * 60;
exports.SLOW_REQUEST_THRESHOLD_MS = 1000;
let MonitoringService = MonitoringService_1 = class MonitoringService {
    redisService;
    logger = new common_1.Logger(MonitoringService_1.name);
    constructor(redisService) {
        this.redisService = redisService;
    }
    getMinuteBucket(timestamp = new Date()) {
        const iso = timestamp.toISOString();
        return iso.slice(0, 16);
    }
    normalizeEndpoint(method, path) {
        const normalized = path
            .replace(/\/[0-9a-f]{24}/gi, '/:id')
            .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
            .replace(/\/\d+/g, '/:id');
        return `${method.toUpperCase()}:${normalized}`;
    }
    async recordResponseTime(method, path, responseTimeMs, statusCode, timestamp = new Date()) {
        if (!this.redisService.isReady()) {
            return;
        }
        const endpoint = this.normalizeEndpoint(method, path);
        const bucket = this.getMinuteBucket(timestamp);
        const ts = timestamp.getTime();
        const isError = statusCode >= 500;
        try {
            const client = this.redisService.getClient();
            const statsKey = exports.MONITORING_KEYS.ENDPOINT_STATS(endpoint, bucket);
            const activeKey = exports.MONITORING_KEYS.ACTIVE_ENDPOINTS;
            const pipeline = client.pipeline();
            pipeline.hincrbyfloat(statsKey, 'count', 1);
            pipeline.hincrbyfloat(statsKey, 'total_ms', responseTimeMs);
            pipeline.expire(statsKey, METRICS_TTL_SECONDS);
            pipeline.hsetnx(statsKey, 'min_ms', String(responseTimeMs));
            pipeline.hsetnx(statsKey, 'max_ms', String(responseTimeMs));
            if (isError) {
                pipeline.hincrbyfloat(statsKey, 'error_count', 1);
            }
            pipeline.zadd(activeKey, ts, endpoint);
            pipeline.expire(activeKey, METRICS_TTL_SECONDS);
            await pipeline.exec();
            await this.updateMinMax(statsKey, responseTimeMs);
        }
        catch (error) {
            this.logger.error('Failed to record response time metric', error);
        }
    }
    async updateMinMax(statsKey, responseTimeMs) {
        try {
            const client = this.redisService.getClient();
            const current = await client.hmget(statsKey, 'min_ms', 'max_ms');
            const currentMin = current[0] !== null ? parseFloat(current[0]) : responseTimeMs;
            const currentMax = current[1] !== null ? parseFloat(current[1]) : responseTimeMs;
            const pipeline = client.pipeline();
            if (responseTimeMs < currentMin) {
                pipeline.hset(statsKey, 'min_ms', String(responseTimeMs));
            }
            if (responseTimeMs > currentMax) {
                pipeline.hset(statsKey, 'max_ms', String(responseTimeMs));
            }
            await pipeline.exec();
        }
        catch (error) {
            this.logger.error('Failed to update min/max metrics', error);
        }
    }
    async getResponseTimeStats(endpoint, fromMinutes = 60) {
        if (!this.redisService.isReady()) {
            return [];
        }
        try {
            const client = this.redisService.getClient();
            const now = new Date();
            const results = [];
            let endpoints;
            if (endpoint) {
                endpoints = [endpoint];
            }
            else {
                const cutoff = now.getTime() - fromMinutes * 60 * 1000;
                endpoints = await client.zrangebyscore(exports.MONITORING_KEYS.ACTIVE_ENDPOINTS, cutoff, '+inf');
            }
            const buckets = this.generateMinuteBuckets(now, fromMinutes);
            for (const ep of endpoints) {
                for (const bucket of buckets) {
                    const statsKey = exports.MONITORING_KEYS.ENDPOINT_STATS(ep, bucket);
                    const stats = await client.hgetall(statsKey);
                    if (stats && Object.keys(stats).length > 0) {
                        const count = parseFloat(stats['count'] || '0');
                        const totalMs = parseFloat(stats['total_ms'] || '0');
                        const minMs = parseFloat(stats['min_ms'] || '0');
                        const maxMs = parseFloat(stats['max_ms'] || '0');
                        const errorCount = parseFloat(stats['error_count'] || '0');
                        results.push({
                            endpoint: ep,
                            minuteBucket: bucket,
                            count,
                            totalMs,
                            minMs,
                            maxMs,
                            avgMs: count > 0 ? totalMs / count : 0,
                            errorCount,
                            errorRate: count > 0 ? errorCount / count : 0,
                        });
                    }
                }
            }
            return results.sort((a, b) => a.minuteBucket.localeCompare(b.minuteBucket));
        }
        catch (error) {
            this.logger.error('Failed to get response time stats', error);
            return [];
        }
    }
    generateMinuteBuckets(now, minutes) {
        const buckets = [];
        for (let i = 0; i < minutes; i++) {
            const d = new Date(now.getTime() - i * 60 * 1000);
            buckets.push(this.getMinuteBucket(d));
        }
        return buckets;
    }
    async getEndpointSummary() {
        return this.getResponseTimeStats(undefined, 60);
    }
    async getSystemMetrics() {
        let activeEndpoints = 0;
        if (this.redisService.isReady()) {
            try {
                const client = this.redisService.getClient();
                const cutoff = Date.now() - 5 * 60 * 1000;
                activeEndpoints = await client.zcount(exports.MONITORING_KEYS.ACTIVE_ENDPOINTS, cutoff, '+inf');
            }
            catch {
            }
        }
        return {
            uptime: process.uptime(),
            memoryUsage: process.memoryUsage(),
            cpuUsage: process.cpuUsage(),
            activeEndpoints,
        };
    }
};
exports.MonitoringService = MonitoringService;
exports.MonitoringService = MonitoringService = MonitoringService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [redis_1.RedisService])
], MonitoringService);
//# sourceMappingURL=monitoring.service.js.map