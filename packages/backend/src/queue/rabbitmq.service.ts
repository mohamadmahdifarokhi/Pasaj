import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * RabbitMQService
 *
 * Provides message queue capabilities for:
 * - Instagram sync job distribution
 * - Content processing notifications
 * - Wallet charge events
 * - Cross-server replication messages
 *
 * Falls back gracefully if RabbitMQ is unavailable (uses in-memory queue).
 */
@Injectable()
export class RabbitMQService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitMQService.name);
  private connection: any = null;
  private channel: any = null;
  private isConnected = false;

  // In-memory fallback queue
  private readonly inMemoryQueues = new Map<string, any[]>();
  private readonly subscribers = new Map<string, ((msg: any) => Promise<void>)[]>();

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    await this.connect();
  }

  async onModuleDestroy() {
    await this.disconnect();
  }

  private async connect() {
    const url = this.configService.get<string>('RABBITMQ_URL');
    if (!url) {
      this.logger.warn('RABBITMQ_URL not configured — using in-memory queue fallback');
      return;
    }

    try {
      // Dynamic import to avoid hard dependency — amqplib is optional
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const amqp = await (async () => { try { return require('amqplib'); } catch { return null; } })();
      if (!amqp) {
        this.logger.warn('amqplib not installed — using in-memory queue fallback');
        return;
      }

      this.connection = await (amqp as any).connect(url);
      this.channel = await this.connection.createChannel();
      this.isConnected = true;
      this.logger.log('RabbitMQ connected');

      this.connection.on('error', (err: Error) => {
        this.logger.error('RabbitMQ connection error', err);
        this.isConnected = false;
      });

      this.connection.on('close', () => {
        this.logger.warn('RabbitMQ connection closed — reconnecting in 5s');
        this.isConnected = false;
        setTimeout(() => this.connect(), 5000);
      });
    } catch (err) {
      this.logger.warn(`RabbitMQ connection failed — using in-memory fallback: ${err}`);
    }
  }

  private async disconnect() {
    try {
      if (this.channel) await this.channel.close();
      if (this.connection) await this.connection.close();
    } catch { /* ignore */ }
  }

  /**
   * Publish a message to a queue.
   */
  async publish(queue: string, message: any): Promise<void> {
    if (this.isConnected && this.channel) {
      await this.channel.assertQueue(queue, { durable: true });
      this.channel.sendToQueue(queue, Buffer.from(JSON.stringify(message)), { persistent: true });
      this.logger.debug(`[RabbitMQ] Published to ${queue}`);
    } else {
      // In-memory fallback
      if (!this.inMemoryQueues.has(queue)) {
        this.inMemoryQueues.set(queue, []);
      }
      this.inMemoryQueues.get(queue)!.push(message);
      this.logger.debug(`[InMemory] Published to ${queue}`);

      // Notify subscribers
      const subs = this.subscribers.get(queue) || [];
      for (const sub of subs) {
        try {
          await sub(message);
        } catch (err) {
          this.logger.error(`Subscriber error for queue ${queue}`, err);
        }
      }
    }
  }

  /**
   * Subscribe to a queue.
   */
  async subscribe(queue: string, handler: (msg: any) => Promise<void>): Promise<void> {
    if (this.isConnected && this.channel) {
      await this.channel.assertQueue(queue, { durable: true });
      await this.channel.consume(queue, async (msg: any) => {
        if (!msg) return;
        try {
          const content = JSON.parse(msg.content.toString());
          await handler(content);
          this.channel.ack(msg);
        } catch (err) {
          this.logger.error(`Handler error for queue ${queue}`, err);
          this.channel.nack(msg, false, false); // Dead-letter
        }
      });
      this.logger.log(`[RabbitMQ] Subscribed to ${queue}`);
    } else {
      // In-memory fallback
      if (!this.subscribers.has(queue)) {
        this.subscribers.set(queue, []);
      }
      this.subscribers.get(queue)!.push(handler);
      this.logger.debug(`[InMemory] Subscribed to ${queue}`);
    }
  }

  get connected(): boolean {
    return this.isConnected;
  }
}

// ─── Queue Names ─────────────────────────────────────────────────────────────

export const QUEUES = {
  INSTAGRAM_SYNC: 'instagram.sync',
  CONTENT_PROCESS: 'content.process',
  WALLET_CHARGE: 'wallet.charge',
  CONTENT_LINK_REMINDER: 'content.link_reminder',
  PRODUCT_INDEX: 'product.index',
  CONTENT_INDEX: 'content.index',
  REPLICATION: 'replication.sync',
} as const;
