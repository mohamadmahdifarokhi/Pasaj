import { registerAs } from '@nestjs/config';

/**
 * Configuration for the foreign server scraper service.
 * Defines server communication, Bunny.net CDN, and scraping parameters.
 *
 * Requirements: 11.1, 11.2
 */
export default registerAs('scraper', () => ({
  // Server identity
  serverRole: process.env.SERVER_ROLE || 'iran',
  serverRegion: process.env.SERVER_REGION || 'ir',
  foreignServerPort: parseInt(process.env.FOREIGN_SERVER_PORT || '3002', 10),

  // Iran server communication
  iranServer: {
    url: process.env.IRAN_SERVER_URL || 'http://localhost:3001',
    apiKey: process.env.IRAN_SERVER_API_KEY || '',
  },

  // Foreign server communication
  foreignServer: {
    url: process.env.FOREIGN_SERVER_URL || 'http://localhost:3002',
    apiKey: process.env.FOREIGN_SERVER_API_KEY || '',
  },

  // Internal API key for mutual authentication
  internalApiKey: process.env.INTERNAL_API_KEY || '',

  // Bunny.net CDN configuration
  bunnyNet: {
    apiKey: process.env.BUNNYNET_API_KEY || '',
    storageZoneName: process.env.BUNNYNET_STORAGE_ZONE || 'pasaj-international',
    storageZonePassword: process.env.BUNNYNET_STORAGE_ZONE_PASSWORD || '',
    region: process.env.BUNNYNET_REGION || 'de',
    publicUrl: process.env.BUNNYNET_PUBLIC_URL || '',
    pullZoneId: process.env.BUNNYNET_PULL_ZONE_ID || '',
  },

  // Scraping parameters
  scraping: {
    maxRequestsPerHour: parseInt(process.env.SCRAPER_MAX_REQUESTS_PER_HOUR || '200', 10),
    requestTimeoutMs: parseInt(process.env.SCRAPER_REQUEST_TIMEOUT_MS || '30000', 10),
    downloadTimeoutMs: parseInt(process.env.SCRAPER_DOWNLOAD_TIMEOUT_MS || '60000', 10),
    retryAttempts: parseInt(process.env.SCRAPER_RETRY_ATTEMPTS || '3', 10),
    retryDelayMs: parseInt(process.env.SCRAPER_RETRY_DELAY_MS || '5000', 10),
  },

  // Health check configuration
  healthCheck: {
    intervalMs: parseInt(process.env.HEALTH_CHECK_INTERVAL_MS || '30000', 10),
    timeoutMs: parseInt(process.env.HEALTH_CHECK_TIMEOUT_MS || '5000', 10),
  },

  // Replication configuration
  replication: {
    // Maximum time to retry failed replications (24 hours)
    maxRetryDurationMs: parseInt(
      process.env.REPLICATION_MAX_RETRY_DURATION_MS || '86400000',
      10,
    ),
    // Alert threshold for queue length
    queueAlertThreshold: parseInt(
      process.env.REPLICATION_QUEUE_ALERT_THRESHOLD || '1000',
      10,
    ),
    // Sync timeout (5 minutes as per requirement 11.2, 11.3)
    syncTimeoutMs: parseInt(process.env.REPLICATION_SYNC_TIMEOUT_MS || '300000', 10),
  },
}));
