import { Module } from '@nestjs/common';
import { MetadataExtractionService } from './metadata-extraction.service';

@Module({
  providers: [MetadataExtractionService],
  exports: [MetadataExtractionService],
})
export class MetadataModule {}
