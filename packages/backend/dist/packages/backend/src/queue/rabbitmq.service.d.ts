import { OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
export declare class RabbitMQService implements OnModuleInit, OnModuleDestroy {
    private readonly configService;
    private readonly logger;
    private connection;
    private channel;
    private isConnected;
    private readonly inMemoryQueues;
    private readonly subscribers;
    constructor(configService: ConfigService);
    onModuleInit(): Promise<void>;
    onModuleDestroy(): Promise<void>;
    private connect;
    private disconnect;
    publish(queue: string, message: any): Promise<void>;
    subscribe(queue: string, handler: (msg: any) => Promise<void>): Promise<void>;
    get connected(): boolean;
}
export declare const QUEUES: {
    readonly INSTAGRAM_SYNC: "instagram.sync";
    readonly CONTENT_PROCESS: "content.process";
    readonly WALLET_CHARGE: "wallet.charge";
    readonly CONTENT_LINK_REMINDER: "content.link_reminder";
    readonly PRODUCT_INDEX: "product.index";
    readonly CONTENT_INDEX: "content.index";
    readonly REPLICATION: "replication.sync";
};
//# sourceMappingURL=rabbitmq.service.d.ts.map