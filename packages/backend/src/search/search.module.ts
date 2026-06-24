import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { TypesenseService } from './typesense.service';
import { ContentIndexingService } from './content-indexing.service';
import { ContentIndexingProcessor } from './content-indexing.processor';
import { SearchController } from './search.controller';
import { SearchAnalyticsService } from './search-analytics.service';
import typesenseConfig from '../config/typesense.config';

/**
 * Search module providing Typesense search functionality
 * with Persian text support and async content indexing.
 *
 * The content-indexing queue ensures the Typesense index is updated
 * within 30 seconds of any content change (Requirement 7.8).
 */
@Module({
  imports: [
    ConfigModule.forFeature(typesenseConfig),
    BullModule.registerQueue({
      name: 'content-indexing',
    }),
  ],
  controllers: [SearchController],
  providers: [TypesenseService, ContentIndexingService, ContentIndexingProcessor, SearchAnalyticsService],
  exports: [TypesenseService, ContentIndexingService, SearchAnalyticsService],
})
export class SearchModule {}
