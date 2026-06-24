import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperService } from './scraper.service';
import { ServerCommunicationService } from './server-communication.service';
import { Cron, CronExpression } from '../utils/safe-require';

// eslint-disable-next-line @typescript-eslint/no-require-imports

/**
 * Scheduler for the foreign server that handles periodic tasks:
 * - Polling Iran server for pending replication jobs
 * - Health check reporting to Iran server
 * - Retry failed replication jobs
 *
 * Requirements: 11.1, 11.2, 11.4
 */
@Injectable()
export class ForeignServerScheduler implements OnModuleInit {
  private readonly logger = new Logger(ForeignServerScheduler.name);
  private isProcessing = false;

  constructor(
    private readonly scraperService: ScraperService,
    private readonly serverCommunicationService: ServerCommunicationService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.logger.log('Foreign server scheduler initialized');
    this.logger.log(
      `Iran server URL: ${this.configService.get<string>('IRAN_SERVER_URL') || 'not configured'}`,
    );
    this.logger.log(
      `Bunny.net region: ${this.configService.get<string>('BUNNYNET_REGION') || 'de'}`,
    );

    // Initial health check on startup
    await this.checkIranServerHealth();
  }

  /**
   * Poll Iran server for pending replication jobs every 30 seconds.
   * This is the main work loop for the foreign server.
   * Requirements: 11.1, 11.2
   */
  @Cron(CronExpression.EVERY_30_SECONDS)
  async pollReplicationJobs(): Promise<void> {
    if (this.isProcessing) {
      this.logger.debug('Already processing jobs, skipping poll cycle');
      return;
    }

    this.isProcessing = true;

    try {
      await this.scraperService.pollAndProcessJobs();
    } catch (error) {
      this.logger.error(
        `Error during job polling: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Check Iran server health every 30 seconds.
   * Logs connectivity status for monitoring.
   * Requirements: 11.4
   */
  @Cron(CronExpression.EVERY_30_SECONDS)
  async checkIranServerHealth(): Promise<void> {
    try {
      const health = await this.serverCommunicationService.checkIranServerHealth();

      if (!health.isHealthy) {
        this.logger.warn(
          `Iran server health check failed: ${health.error || 'unknown error'}`,
        );
      } else {
        this.logger.debug(
          `Iran server healthy (response time: ${health.responseTimeMs}ms)`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Health check error: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
