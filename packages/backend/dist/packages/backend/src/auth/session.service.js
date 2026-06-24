"use strict";
var SessionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SessionService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const redis_service_1 = require("../redis/redis.service");
const crypto = tslib_1.__importStar(require("crypto"));
let SessionService = SessionService_1 = class SessionService {
    redisService;
    logger = new common_1.Logger(SessionService_1.name);
    constructor(redisService) {
        this.redisService = redisService;
    }
    generateSessionId() {
        return crypto.randomBytes(32).toString('hex');
    }
    async createSession(userId, email, username, ipAddress, userAgent) {
        const sessionId = this.generateSessionId();
        const sessionData = {
            userId,
            email,
            username,
            ipAddress,
            userAgent,
            createdAt: new Date(),
            lastActivityAt: new Date(),
        };
        const key = redis_service_1.REDIS_KEY_PATTERNS.SESSION(sessionId);
        await this.redisService.setJson(key, sessionData, redis_service_1.REDIS_TTL.SESSION);
        this.logger.log(`Session created for user ${userId}: ${sessionId}`);
        return sessionId;
    }
    async getSession(sessionId) {
        const key = redis_service_1.REDIS_KEY_PATTERNS.SESSION(sessionId);
        const sessionData = await this.redisService.getJson(key);
        if (!sessionData) {
            return null;
        }
        return sessionData;
    }
    async refreshSession(sessionId) {
        const sessionData = await this.getSession(sessionId);
        if (!sessionData) {
            return false;
        }
        sessionData.lastActivityAt = new Date();
        const key = redis_service_1.REDIS_KEY_PATTERNS.SESSION(sessionId);
        await this.redisService.setJson(key, sessionData, redis_service_1.REDIS_TTL.SESSION);
        this.logger.debug(`Session refreshed: ${sessionId}`);
        return true;
    }
    async deleteSession(sessionId) {
        const key = redis_service_1.REDIS_KEY_PATTERNS.SESSION(sessionId);
        await this.redisService.del(key);
        this.logger.log(`Session deleted: ${sessionId}`);
    }
    async deleteAllUserSessions(userId) {
        const pattern = redis_service_1.REDIS_KEY_PATTERNS.SESSION('*');
        const keys = await this.redisService.keys(pattern);
        let deletedCount = 0;
        for (const key of keys) {
            const sessionData = await this.redisService.getJson(key);
            if (sessionData && sessionData.userId === userId) {
                await this.redisService.del(key);
                deletedCount++;
            }
        }
        this.logger.log(`Deleted ${deletedCount} sessions for user ${userId}`);
        return deletedCount;
    }
    async getUserSessions(userId) {
        const pattern = redis_service_1.REDIS_KEY_PATTERNS.SESSION('*');
        const keys = await this.redisService.keys(pattern);
        const sessions = [];
        for (const key of keys) {
            const sessionData = await this.redisService.getJson(key);
            if (sessionData && sessionData.userId === userId) {
                sessions.push(sessionData);
            }
        }
        return sessions;
    }
    async validateSession(sessionId) {
        const key = redis_service_1.REDIS_KEY_PATTERNS.SESSION(sessionId);
        return await this.redisService.exists(key);
    }
};
exports.SessionService = SessionService;
exports.SessionService = SessionService = SessionService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [redis_service_1.RedisService])
], SessionService);
//# sourceMappingURL=session.service.js.map