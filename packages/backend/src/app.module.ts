import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthController } from './health.controller';
import { RedisModule } from './redis';
import { SearchModule } from './search';
import { AuthModule } from './auth/auth.module';
import { UploadModule } from './upload/upload.module';
import { StorageModule } from './storage/storage.module';
import { VideoCompressionModule } from './video-compression/video-compression.module';
import { ImageOptimizationModule } from './image-optimization/image-optimization.module';
import { ProductsModule } from './products/products.module';
import { StorefrontsModule } from './storefronts/storefronts.module';
import { ContentModule } from './content/content.module';
import { SubscriptionModule } from './subscription/subscription.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { BackupModule } from './backup/backup.module';
import { ImportModule } from './import/import.module';
import { QrCodeModule } from './qr-code/qr-code.module';
import { ShortLinkModule } from './short-link/short-link.module';
import { EmailModule } from './email/email.module';
import { MonitoringModule } from './monitoring/monitoring.module';
import { ModerationModule } from './moderation/moderation.module';
import { ScraperModule } from './scraper/scraper.module';
import { ReplicationModule } from './replication/replication.module';
import { SecurityModule, mongoSanitizePlugin } from './security';
import { AnalyticsModule } from './analytics/analytics.module';
import { ApiV1Module } from './api-v1/api-v1.module';
import { WalletModule } from './wallet/wallet.module';
import { MediaProxyModule } from './media-proxy/media-proxy.module';
import { MarketingModule } from './marketing/marketing.module';
import * as mongoose from 'mongoose';

// Register the NoSQL injection prevention plugin globally for all Mongoose schemas.
// This provides defense-in-depth by sanitizing query filters at the database layer.
// Requirements: 19.1 (Security and Authentication)
mongoose.plugin(mongoSanitizePlugin);

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        uri: configService.get<string>('MONGODB_URI') || 'mongodb://localhost:27017/pasaj',
        // Enable command monitoring for DbQueryMonitorService (Requirement 23.2)
        monitorCommands: true,
        // Ensure UTF-8 encoding for all string fields
        // MongoDB uses UTF-8 by default, but we explicitly set connection options
        connectionFactory: (connection) => {
          connection.on('connected', () => {
            console.log('MongoDB connected with UTF-8 encoding support and command monitoring');
          });
          return connection;
        },
      }),
      inject: [ConfigService],
    }),
    RedisModule,
    SearchModule,
    AuthModule,
    UploadModule,
    StorageModule,
    SubscriptionModule,
    ApiKeysModule,
    VideoCompressionModule,
    ImageOptimizationModule,
    ProductsModule,
    StorefrontsModule,
    ContentModule,
    ImportModule,
    QrCodeModule,
    ShortLinkModule,
    BackupModule,
    EmailModule,
    ModerationModule,
    MonitoringModule,
    ScraperModule,
    ReplicationModule,
    SecurityModule,
    AnalyticsModule,
    ApiV1Module,
    WalletModule,
    MediaProxyModule,
    MarketingModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
