import { Module } from '@nestjs/common';
import { ImageOptimizationService } from './image-optimization.service';

@Module({
  providers: [ImageOptimizationService],
  exports: [ImageOptimizationService],
})
export class ImageOptimizationModule {}
