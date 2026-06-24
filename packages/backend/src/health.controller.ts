import { Controller, Get } from '@nestjs/common';
import { RedisService } from './redis';

@Controller('health')
export class HealthController {
  constructor(private readonly redisService: RedisService) {}

  @Get()
  check() {
    const redisStatus = this.redisService.isReady() ? 'connected' : 'disconnected';

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'pasaj-backend',
      redis: redisStatus,
    };
  }
}

