import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosError } from 'axios';
import {
  ServerHealthStatus,
  ContentSyncPayload,
  ReplicationJob,
  ReplicationResult,
} from './scraper.types';

/**
 * Service for HTTP communication between Iran and foreign servers.
 * Manages bidirectional sync, health checks, and content replication.
 * Requirements: 11.1, 11.2, 11.3, 11.4
 */
@Injectable()
export class ServerCommunicationService {
  private readonly logger = new Logger(ServerCommunicationService.name);

  private readonly iranClient: AxiosInstance;
  private readonly foreignClient: AxiosInstance;

  private readonly iranServerUrl: string;
  private readonly foreignServerUrl: string;
  private readonly iranApiKey: string;
  private readonly foreignApiKey: string;

  constructor(private readonly configService: ConfigService) {
    this.iranServerUrl =
      this.configService.get<string>('IRAN_SERVER_URL') || 'http://localhost:3001';
    this.foreignServerUrl =
      this.configService.get<string>('FOREIGN_SERVER_URL') || 'http://localhost:3002';
    this.iranApiKey =
      this.configService.get<string>('IRAN_SERVER_API_KEY') || '';
    this.foreignApiKey =
      this.configService.get<string>('FOREIGN_SERVER_API_KEY') || '';

    this.iranClient = this.createHttpClient(this.iranServerUrl, this.iranApiKey);
    this.foreignClient = this.createHttpClient(
      this.foreignServerUrl,
      this.foreignApiKey,
    );
  }

  /**
   * Check health of the Iran server
   */
  async checkIranServerHealth(): Promise<ServerHealthStatus> {
    return this.checkServerHealth('iran', this.iranClient);
  }

  /**
   * Check health of the foreign server
   */
  async checkForeignServerHealth(): Promise<ServerHealthStatus> {
    return this.checkServerHealth('foreign', this.foreignClient);
  }

  /**
   * Send content sync payload to the Iran server
   * Called by the foreign server after scraping/downloading content
   */
  async syncContentToIran(payload: ContentSyncPayload): Promise<boolean> {
    try {
      this.logger.log(
        `Syncing content ${payload.contentId} to Iran server`,
      );

      await this.iranClient.post('/api/internal/content/sync', payload);

      this.logger.log(
        `Content ${payload.contentId} synced to Iran server successfully`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to sync content ${payload.contentId} to Iran server: ${this.getErrorMessage(error)}`,
      );
      return false;
    }
  }

  /**
   * Send content sync payload to the foreign server
   * Called by the Iran server to replicate content internationally
   */
  async syncContentToForeign(payload: ContentSyncPayload): Promise<boolean> {
    try {
      this.logger.log(
        `Syncing content ${payload.contentId} to foreign server`,
      );

      await this.foreignClient.post('/api/internal/content/sync', payload);

      this.logger.log(
        `Content ${payload.contentId} synced to foreign server successfully`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to sync content ${payload.contentId} to foreign server: ${this.getErrorMessage(error)}`,
      );
      return false;
    }
  }

  /**
   * Dispatch a replication job to the foreign server
   * Used when Iran server needs foreign server to download/process content
   */
  async dispatchReplicationJob(job: ReplicationJob): Promise<boolean> {
    try {
      this.logger.log(
        `Dispatching replication job for content ${job.contentId} to foreign server`,
      );

      await this.foreignClient.post('/api/internal/replication/jobs', job);

      this.logger.log(
        `Replication job for content ${job.contentId} dispatched successfully`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to dispatch replication job for content ${job.contentId}: ${this.getErrorMessage(error)}`,
      );
      return false;
    }
  }

  /**
   * Notify Iran server that a replication job completed
   */
  async notifyReplicationComplete(result: ReplicationResult): Promise<boolean> {
    try {
      this.logger.log(
        `Notifying Iran server of replication completion for content ${result.contentId}`,
      );

      await this.iranClient.post(
        '/api/internal/replication/complete',
        result,
      );

      return true;
    } catch (error) {
      this.logger.error(
        `Failed to notify Iran server of replication completion: ${this.getErrorMessage(error)}`,
      );
      return false;
    }
  }

  /**
   * Fetch pending replication jobs from Iran server
   * Used by foreign server to poll for work
   */
  async fetchPendingJobs(): Promise<ReplicationJob[]> {
    try {
      const response = await this.iranClient.get<ReplicationJob[]>(
        '/api/internal/replication/jobs/pending',
      );
      return response.data || [];
    } catch (error) {
      this.logger.error(
        `Failed to fetch pending replication jobs: ${this.getErrorMessage(error)}`,
      );
      return [];
    }
  }

  /**
   * Update import job progress on Iran server
   */
  async updateImportJobProgress(
    jobId: string,
    progress: { completed: number; failed: number; currentItem?: string },
  ): Promise<boolean> {
    try {
      await this.iranClient.patch(
        `/api/internal/import-jobs/${jobId}/progress`,
        progress,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to update import job progress for ${jobId}: ${this.getErrorMessage(error)}`,
      );
      return false;
    }
  }

  /**
   * Mark import job as completed on Iran server
   */
  async completeImportJob(
    jobId: string,
    summary: { total: number; completed: number; failed: number },
  ): Promise<boolean> {
    try {
      await this.iranClient.post(
        `/api/internal/import-jobs/${jobId}/complete`,
        summary,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to complete import job ${jobId}: ${this.getErrorMessage(error)}`,
      );
      return false;
    }
  }

  /**
   * Mark import job as failed on Iran server
   */
  async failImportJob(jobId: string, error: string): Promise<boolean> {
    try {
      await this.iranClient.post(
        `/api/internal/import-jobs/${jobId}/fail`,
        { error },
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to mark import job ${jobId} as failed: ${this.getErrorMessage(error)}`,
      );
      return false;
    }
  }

  /**
   * Dispatch an Instagram import job to the foreign server.
   * The foreign server will scrape the account, download media to Bunny.net,
   * and call back to update progress on the Iran server.
   *
   * Requirements: 4.2, 4.3
   */
  async dispatchInstagramImportJob(payload: {
    jobId: string;
    userId: string;
    sourceUsername: string;
    options: {
      contentTypes: ('posts' | 'reels' | 'stories')[];
      dateRange?: { start: Date; end: Date };
      maxItems?: number;
      includeCarousels: boolean;
    };
  }): Promise<boolean> {
    try {
      this.logger.log(
        `Dispatching Instagram import job ${payload.jobId} for @${payload.sourceUsername} to foreign server`,
      );

      await this.foreignClient.post('/api/internal/import-jobs/instagram', payload);

      this.logger.log(
        `Instagram import job ${payload.jobId} dispatched to foreign server`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to dispatch Instagram import job ${payload.jobId}: ${this.getErrorMessage(error)}`,
      );
      return false;
    }
  }

  /**
   * Check if the foreign server is reachable from Iran server
   */
  async isForeignServerAvailable(): Promise<boolean> {
    const health = await this.checkForeignServerHealth();
    return health.isHealthy;
  }

  /**
   * Check if the Iran server is reachable from foreign server
   */
  async isIranServerAvailable(): Promise<boolean> {
    const health = await this.checkIranServerHealth();
    return health.isHealthy;
  }

  /**
   * Create an Axios HTTP client with authentication headers
   */
  private createHttpClient(baseUrl: string, apiKey: string): AxiosInstance {
    const client = axios.create({
      baseURL: baseUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-API-Key': apiKey,
        'X-Server-Role': 'internal',
      },
    });

    // Request interceptor for logging
    client.interceptors.request.use(
      (config) => {
        this.logger.debug(
          `→ ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`,
        );
        return config;
      },
      (error) => {
        this.logger.error(`Request error: ${error.message}`);
        return Promise.reject(error);
      },
    );

    // Response interceptor for logging
    client.interceptors.response.use(
      (response) => {
        this.logger.debug(
          `← ${response.status} ${response.config.url}`,
        );
        return response;
      },
      (error: AxiosError) => {
        const status = error.response?.status;
        const url = error.config?.url;
        this.logger.error(`← ${status || 'ERR'} ${url}: ${error.message}`);
        return Promise.reject(error);
      },
    );

    return client;
  }

  /**
   * Check health of a server using its health endpoint
   */
  private async checkServerHealth(
    server: 'iran' | 'foreign',
    client: AxiosInstance,
  ): Promise<ServerHealthStatus> {
    const startTime = Date.now();

    try {
      await client.get('/api/health', { timeout: 5000 });

      const responseTimeMs = Date.now() - startTime;

      return {
        server,
        isHealthy: true,
        lastCheckedAt: new Date(),
        responseTimeMs,
      };
    } catch (error) {
      return {
        server,
        isHealthy: false,
        lastCheckedAt: new Date(),
        error: this.getErrorMessage(error),
      };
    }
  }

  /**
   * Extract a readable error message from an error object
   */
  private getErrorMessage(error: unknown): string {
    if (error instanceof AxiosError) {
      return error.response
        ? `HTTP ${error.response.status}: ${JSON.stringify(error.response.data)}`
        : error.message;
    }
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  }
}
