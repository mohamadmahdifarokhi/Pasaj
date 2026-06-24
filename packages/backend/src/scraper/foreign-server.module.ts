import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScraperService } from './scraper.service';
import { ScraperController } from './scraper.controller';
import { BunnyNetService } from './bunnynet.service';
import { ServerCommunicationService } from './server-communication.service';
import { InstagramImportScraperService } from './instagram-import-scraper.service';
import { ForeignServerScheduler } from './foreign-server.scheduler';
import { ForeignServerHealthController } from './foreign-server-health.controller';
import scraperConfig from '../config/scraper.config';
import { ScheduleModule } from '../utils/safe-require';

// eslint-disable-next-line @typescript-eslint/no-require-imports

/**
 * ForeignServerModule is the root module for the foreign server deployment.
 *
 * The foreign server runs as a standalone NestJS application deployed in
 * Germany/Netherlands. It handles:
 * - Instagram content scraping (bulk import)
 * - Content replication from Iran server to Bunny.net CDN
 * - Periodic health checks and job polling from Iran server
 *
 * Communication with the Iran server is done via authenticated HTTP endpoints.
 *
 * Requirements: 11.1, 11.2
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.foreign', '.env'],
      load: [scraperConfig],
    }),
    ScheduleModule.forRoot(),
  ],
  controllers: [ScraperController, ForeignServerHealthController],
  providers: [
    ScraperService,
    BunnyNetService,
    ServerCommunicationService,
    InstagramImportScraperService,
    ForeignServerScheduler,
  ],
})
export class ForeignServerModule {}
