"use strict";
var RabbitMQService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.QUEUES = exports.RabbitMQService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
let RabbitMQService = RabbitMQService_1 = class RabbitMQService {
    configService;
    logger = new common_1.Logger(RabbitMQService_1.name);
    connection = null;
    channel = null;
    isConnected = false;
    inMemoryQueues = new Map();
    subscribers = new Map();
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
        const url = this.configService.get('RABBITMQ_URL');
        if (!url) {
            this.logger.warn('RABBITMQ_URL not configured — using in-memory queue fallback');
            return;
        }
        try {
            const amqp = await (async () => { try {
                return require('amqplib');
            }
            catch {
                return null;
            } })();
            if (!amqp) {
                this.logger.warn('amqplib not installed — using in-memory queue fallback');
                return;
            }
            this.connection = await amqp.connect(url);
            this.channel = await this.connection.createChannel();
            this.isConnected = true;
            this.logger.log('RabbitMQ connected');
            this.connection.on('error', (err) => {
                this.logger.error('RabbitMQ connection error', err);
                this.isConnected = false;
            });
            this.connection.on('close', () => {
                this.logger.warn('RabbitMQ connection closed — reconnecting in 5s');
                this.isConnected = false;
                setTimeout(() => this.connect(), 5000);
            });
        }
        catch (err) {
            this.logger.warn(`RabbitMQ connection failed — using in-memory fallback: ${err}`);
        }
    }
    async disconnect() {
        try {
            if (this.channel)
                await this.channel.close();
            if (this.connection)
                await this.connection.close();
        }
        catch { }
    }
    async publish(queue, message) {
        if (this.isConnected && this.channel) {
            await this.channel.assertQueue(queue, { durable: true });
            this.channel.sendToQueue(queue, Buffer.from(JSON.stringify(message)), { persistent: true });
            this.logger.debug(`[RabbitMQ] Published to ${queue}`);
        }
        else {
            if (!this.inMemoryQueues.has(queue)) {
                this.inMemoryQueues.set(queue, []);
            }
            this.inMemoryQueues.get(queue).push(message);
            this.logger.debug(`[InMemory] Published to ${queue}`);
            const subs = this.subscribers.get(queue) || [];
            for (const sub of subs) {
                try {
                    await sub(message);
                }
                catch (err) {
                    this.logger.error(`Subscriber error for queue ${queue}`, err);
                }
            }
        }
    }
    async subscribe(queue, handler) {
        if (this.isConnected && this.channel) {
            await this.channel.assertQueue(queue, { durable: true });
            await this.channel.consume(queue, async (msg) => {
                if (!msg)
                    return;
                try {
                    const content = JSON.parse(msg.content.toString());
                    await handler(content);
                    this.channel.ack(msg);
                }
                catch (err) {
                    this.logger.error(`Handler error for queue ${queue}`, err);
                    this.channel.nack(msg, false, false);
                }
            });
            this.logger.log(`[RabbitMQ] Subscribed to ${queue}`);
        }
        else {
            if (!this.subscribers.has(queue)) {
                this.subscribers.set(queue, []);
            }
            this.subscribers.get(queue).push(handler);
            this.logger.debug(`[InMemory] Subscribed to ${queue}`);
        }
    }
    get connected() {
        return this.isConnected;
    }
};
exports.RabbitMQService = RabbitMQService;
exports.RabbitMQService = RabbitMQService = RabbitMQService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], RabbitMQService);
exports.QUEUES = {
    INSTAGRAM_SYNC: 'instagram.sync',
    CONTENT_PROCESS: 'content.process',
    WALLET_CHARGE: 'wallet.charge',
    CONTENT_LINK_REMINDER: 'content.link_reminder',
    PRODUCT_INDEX: 'product.index',
    CONTENT_INDEX: 'content.index',
    REPLICATION: 'replication.sync',
};
//# sourceMappingURL=rabbitmq.service.js.map