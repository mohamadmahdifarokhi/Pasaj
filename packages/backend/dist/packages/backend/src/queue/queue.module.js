"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QueueModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const bull_1 = require("@nestjs/bull");
const config_1 = require("@nestjs/config");
const rabbitmq_service_1 = require("./rabbitmq.service");
let QueueModule = class QueueModule {
};
exports.QueueModule = QueueModule;
exports.QueueModule = QueueModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            bull_1.BullModule.forRootAsync({
                imports: [config_1.ConfigModule],
                useFactory: async (configService) => ({
                    redis: {
                        host: configService.get('REDIS_HOST') || 'localhost',
                        port: configService.get('REDIS_PORT') || 6379,
                        password: configService.get('REDIS_PASSWORD'),
                    },
                }),
                inject: [config_1.ConfigService],
            }),
            bull_1.BullModule.registerQueue({
                name: 'verification-review',
            }),
            bull_1.BullModule.registerQueue({
                name: 'video-compression',
            }),
            bull_1.BullModule.registerQueue({
                name: 'content-indexing',
            }),
            bull_1.BullModule.registerQueue({
                name: 'content-replication',
            }),
        ],
        providers: [rabbitmq_service_1.RabbitMQService],
        exports: [bull_1.BullModule, rabbitmq_service_1.RabbitMQService],
    })
], QueueModule);
//# sourceMappingURL=queue.module.js.map