import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ServerCommunicationService } from './server-communication.service';

/**
 * Health controller for the foreign server.
 * Provides health check endpoints for monitoring and load balancers.
 * Requirements: 11.1
 */
@Controller('api')
export class ForeignServerHealthController {
  constructor(
    private readonly configService: ConfigService,
    private readonly serverCommunicationService: ServerCommunicationService,
  ) {}

  /**
   * Basic health check endpoint.
   * Returns server status and role information.
   */
  @Get('health')
  getHealth(): {
    status: string;
    server: string;
    role: string;
    region: string;
    timestamp: string;
    version: string;
  } {
    return {
      status: 'ok',
      server: 'foreign',
      role: 'scraper',
      region: this.configService.get<string>('SERVER_REGION') || 'eu',
      timestamp: new Date().toISOString(),
      version: this.configService.get<string>('APP_VERSION') || '1.0.0',
    };
  }

  /**
   * Detailed health check including connectivity to Iran server and Bunny.net.
   * Used for monitoring dashboards.
   */
  @Get('health/detailed')
  async getDetailedHealth(): Promise<{
    status: string;
    server: string;
    role: string;
    region: string;
    timestamp: string;
    connections: {
      iranServer: { healthy: boolean; responseTimeMs?: number; error?: string };
      bunnyNet: { configured: boolean };
    };
    config: {
      iranServerUrl: string;
      bunnyNetRegion: string;
      bunnyNetStorageZone: string;
    };
  }> {
    const iranHealth = await this.serverCommunicationService.checkIranServerHealth();

    return {
      status: iranHealth.isHealthy ? 'ok' : 'degraded',
      server: 'foreign',
      role: 'scraper',
      region: this.configService.get<string>('SERVER_REGION') || 'eu',
      timestamp: new Date().toISOString(),
      connections: {
        iranServer: {
          healthy: iranHealth.isHealthy,
          responseTimeMs: iranHealth.responseTimeMs,
          error: iranHealth.error,
        },
        bunnyNet: {
          configured: Boolean(this.configService.get<string>('BUNNYNET_API_KEY')),
        },
      },
      config: {
        iranServerUrl: this.maskUrl(
          this.configService.get<string>('IRAN_SERVER_URL') || '',
        ),
        bunnyNetRegion: this.configService.get<string>('BUNNYNET_REGION') || 'de',
        bunnyNetStorageZone:
          this.configService.get<string>('BUNNYNET_STORAGE_ZONE') || '',
      },
    };
  }

  /**
   * Mask sensitive parts of a URL for safe display in health responses.
   */
  private maskUrl(url: string): string {
    if (!url) return 'not configured';
    try {
      const parsed = new URL(url);
      return `${parsed.protocol}//${parsed.hostname}:${parsed.port || '443'}`;
    } catch {
      return 'invalid url';
    }
  }
}
