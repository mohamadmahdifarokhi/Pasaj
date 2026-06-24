"use strict";
var RedisService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.RedisService = exports.REDIS_TTL = exports.REDIS_KEY_PATTERNS = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const ioredis_1 = tslib_1.__importDefault(require("ioredis"));
exports.REDIS_KEY_PATTERNS = {
    SESSION: (sessionId) => `session:${sessionId}`,
    CACHE: (resource, id) => `cache:${resource}:${id}`,
    RATE_LIMIT: (userId, endpoint) => `ratelimit:${userId}:${endpoint}`,
    UPLOAD_SESSION: (sessionId) => `upload:${sessionId}`,
    BATCH_UPLOAD_SESSION: (batchId) => `batch_upload:${batchId}`,
    STORAGE_USAGE: (userId) => `storage:${userId}`,
    SUBSCRIPTION: (userId) => `subscription:${userId}`,
    PROCESSING_STATUS: (contentId) => `processing:${contentId}`,
    ANALYTICS_BUFFER: (date) => `analytics:buffer:${date}`,
    STORAGE_WARNING_SENT: (userId) => `storage_warning:${userId}`,
    LOW_STOCK_ALERT: (productId) => `low_stock_alert:${productId}`,
};
exports.REDIS_TTL = {
    SESSION: 7 * 24 * 60 * 60,
    CACHE_SHORT: 5 * 60,
    CACHE_MEDIUM: 60 * 60,
    CACHE_LONG: 24 * 60 * 60,
    RATE_LIMIT: 15 * 60,
    UPLOAD_SESSION: 24 * 60 * 60,
    STORAGE_USAGE: 60 * 60,
    SUBSCRIPTION: 60 * 60,
    PROCESSING_STATUS: 60 * 60,
    ANALYTICS_BUFFER: 10 * 60,
};
let RedisService = RedisService_1 = class RedisService {
    configService;
    logger = new common_1.Logger(RedisService_1.name);
    client;
    isConnected = false;
    constructor(configService) {
        this.configService = configService;
    }
    async onModuleInit() {
        await this.connect();
    }
    async onModuleDestroy() {
        await this.disconnect();
    }
    async connect() {
        const redisConfig = {
            host: this.configService.get('redis.host'),
            port: this.configService.get('redis.port'),
            password: this.configService.get('redis.password'),
            db: this.configService.get('redis.db'),
            retryStrategy: this.configService.get('redis.retryStrategy'),
            maxRetriesPerRequest: this.configService.get('redis.maxRetriesPerRequest'),
            enableReadyCheck: this.configService.get('redis.enableReadyCheck'),
            enableOfflineQueue: this.configService.get('redis.enableOfflineQueue'),
            connectTimeout: this.configService.get('redis.connectTimeout'),
            lazyConnect: true,
        };
        this.client = new ioredis_1.default(redisConfig);
        this.client.on('connect', () => {
            this.logger.log('Redis client connecting...');
        });
        this.client.on('ready', () => {
            this.isConnected = true;
            this.logger.log('Redis client connected and ready');
        });
        this.client.on('error', (error) => {
            this.logger.error('Redis client error:', error);
            this.isConnected = false;
        });
        this.client.on('close', () => {
            this.logger.warn('Redis connection closed');
            this.isConnected = false;
        });
        this.client.on('reconnecting', () => {
            this.logger.log('Redis client reconnecting...');
        });
        try {
            await this.client.connect();
        }
        catch (error) {
            this.logger.error('Failed to connect to Redis:', error);
            this.logger.warn('Application will continue without Redis. Redis will reconnect automatically.');
        }
    }
    async disconnect() {
        if (this.client) {
            await this.client.quit();
            this.logger.log('Redis client disconnected');
        }
    }
    getClient() {
        if (!this.isConnected) {
            throw new Error('Redis client is not connected');
        }
        return this.client;
    }
    isReady() {
        return this.isConnected;
    }
    async set(key, value, ttl) {
        if (ttl) {
            await this.client.setex(key, ttl, value);
        }
        else {
            await this.client.set(key, value);
        }
    }
    async get(key) {
        return await this.client.get(key);
    }
    async del(key) {
        return await this.client.del(key);
    }
    async exists(key) {
        const result = await this.client.exists(key);
        return result === 1;
    }
    async expire(key, seconds) {
        const result = await this.client.expire(key, seconds);
        return result === 1;
    }
    async incr(key) {
        return await this.client.incr(key);
    }
    async decr(key) {
        return await this.client.decr(key);
    }
    async setJson(key, value, ttl) {
        const jsonString = JSON.stringify(value);
        await this.set(key, jsonString, ttl);
    }
    async getJson(key) {
        const value = await this.get(key);
        if (!value)
            return null;
        try {
            return JSON.parse(value);
        }
        catch (error) {
            this.logger.error(`Failed to parse JSON for key ${key}:`, error);
            return null;
        }
    }
    async mget(...keys) {
        return await this.client.mget(...keys);
    }
    async delByPattern(pattern) {
        const keys = await this.client.keys(pattern);
        if (keys.length === 0)
            return 0;
        return await this.client.del(...keys);
    }
    async keys(pattern) {
        return await this.client.keys(pattern);
    }
    async hset(key, field, value) {
        return await this.client.hset(key, field, value);
    }
    async hget(key, field) {
        return await this.client.hget(key, field);
    }
    async hgetall(key) {
        return await this.client.hgetall(key);
    }
    async hdel(key, ...fields) {
        return await this.client.hdel(key, ...fields);
    }
    async lpush(key, ...values) {
        return await this.client.lpush(key, ...values);
    }
    async rpush(key, ...values) {
        return await this.client.rpush(key, ...values);
    }
    async lpop(key) {
        return await this.client.lpop(key);
    }
    async rpop(key) {
        return await this.client.rpop(key);
    }
    async lrange(key, start, stop) {
        return await this.client.lrange(key, start, stop);
    }
    async sadd(key, ...members) {
        return await this.client.sadd(key, ...members);
    }
    async smembers(key) {
        return await this.client.smembers(key);
    }
    async sismember(key, member) {
        const result = await this.client.sismember(key, member);
        return result === 1;
    }
    async srem(key, ...members) {
        return await this.client.srem(key, ...members);
    }
};
exports.RedisService = RedisService;
exports.RedisService = RedisService = RedisService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], RedisService);
//# sourceMappingURL=redis.service.js.map