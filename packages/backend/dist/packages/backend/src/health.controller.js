"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HealthController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const redis_1 = require("./redis");
let HealthController = class HealthController {
    redisService;
    constructor(redisService) {
        this.redisService = redisService;
    }
    check() {
        const redisStatus = this.redisService.isReady() ? 'connected' : 'disconnected';
        return {
            status: 'ok',
            timestamp: new Date().toISOString(),
            service: 'pasaj-backend',
            redis: redisStatus,
        };
    }
};
exports.HealthController = HealthController;
tslib_1.__decorate([
    (0, common_1.Get)(),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", void 0)
], HealthController.prototype, "check", null);
exports.HealthController = HealthController = tslib_1.__decorate([
    (0, common_1.Controller)('health'),
    tslib_1.__metadata("design:paramtypes", [redis_1.RedisService])
], HealthController);
//# sourceMappingURL=health.controller.js.map