import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ForeignServerModule } from './foreign-server.module';

/**
 * Entry point for the foreign server (scraper service).
 *
 * This is a standalone NestJS application deployed on a server in
 * Germany/Netherlands. It handles:
 * - Instagram content scraping for bulk imports
 * - Content replication between Iran and foreign servers
 * - Bunny.net CDN integration for international content delivery
 *
 * The foreign server communicates with the Iran server via authenticated
 * HTTP endpoints using the INTERNAL_API_KEY for mutual authentication.
 *
 * Requirements: 11.1, 11.2
 */
async function bootstrap(): Promise<void> {
  const logger = new Logger('ForeignServer');

  const app = await NestFactory.create(ForeignServerModule, {
    logger: ['error', 'warn', 'log', 'debug'],
  });

  // Enable CORS for internal communication
  app.enableCors({
    origin: process.env.IRAN_SERVER_URL || 'http://localhost:3001',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-Internal-API-Key', 'X-Server-Role'],
    credentials: true,
  });

  const port = process.env.FOREIGN_SERVER_PORT || 3002;

  await app.listen(port);

  logger.log(`🚀 Foreign scraper server running on port ${port}`);
  logger.log(`📍 Server region: ${process.env.SERVER_REGION || 'eu'}`);
  logger.log(`🔗 Iran server: ${process.env.IRAN_SERVER_URL || 'not configured'}`);
  logger.log(`☁️  Bunny.net zone: ${process.env.BUNNYNET_STORAGE_ZONE || 'not configured'}`);
}

bootstrap();
