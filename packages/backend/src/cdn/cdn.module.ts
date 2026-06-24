import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CDNService } from './cdn.service';
import cdnConfig from '../config/cdn.config';

@Module({
  imports: [
    ConfigModule.forFeature(cdnConfig),
  ],
  providers: [CDNService],
  exports: [CDNService],
})
export class CDNModule {}
