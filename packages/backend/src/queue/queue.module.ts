import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RabbitMQService } from './rabbitmq.service';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        redis: {
          host: configService.get('REDIS_HOST') || 'localhost',
          port: configService.get('REDIS_PORT') || 6379,
          password: configService.get('REDIS_PASSWORD'),
        },
      }),
      inject: [ConfigService],
    }),
    BullModule.registerQueue({
      name: 'verification-review',
    }),
    BullModule.registerQueue({
      name: 'video-compression',
    }),
    BullModule.registerQueue({
      name: 'content-indexing',
    }),
    BullModule.registerQueue({
      name: 'content-replication',
    }),
  ],
  providers: [RabbitMQService],
  exports: [BullModule, RabbitMQService],
})
export class QueueModule {}
