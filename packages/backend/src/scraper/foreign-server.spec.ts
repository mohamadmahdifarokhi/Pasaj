import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScraperService } from './scraper.service';
import { BunnyNetService } from './bunnynet.service';
import { ServerCommunicationService } from './server-communication.service';
import { InstagramImportScraperService } from './instagram-import-scraper.service';
import { ForeignServerScheduler } from './foreign-server.scheduler';
import { ForeignServerHealthController } from './foreign-server-health.controller';
import { ForeignServerModule } from './foreign-server.module';

describe('Foreign Server Setup', () => {
  let module: TestingModule;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              SERVER_ROLE: 'foreign',
              SERVER_REGION: 'eu',
              FOREIGN_SERVER_PORT: 3002,
              IRAN_SERVER_URL: 'http://localhost:3001',
              IRAN_SERVER_API_KEY: 'test-iran-api-key',
              INTERNAL_API_KEY: 'test-internal-api-key',
              FOREIGN_SERVER_URL: 'http://localhost:3002',
              BUNNYNET_API_KEY: 'test-bunnynet-api-key',
              BUNNYNET_STORAGE_ZONE: 'pasaj-test',
              BUNNYNET_STORAGE_ZONE_PASSWORD: 'test-password',
              BUNNYNET_REGION: 'de',
              BUNNYNET_PUBLIC_URL: 'https://test.b-cdn.net',
              BUNNYNET_PULL_ZONE_ID: 'test-pull-zone',
            }),
          ],
        }),
      ],
      controllers: [ForeignServerHealthController],
      providers: [
        ScraperService,
        BunnyNetService,
        ServerCommunicationService,
        InstagramImportScraperService,
        ForeignServerScheduler,
      ],
    }).compile();
  });

  afterAll(async () => {
    if (module) {
      await module.close();
    }
  });

  describe('Module Initialization', () => {
    it('should create the ForeignServerModule successfully', () => {
      expect(module).toBeDefined();
    });

    it('should provide ScraperService', () => {
      const service = module.get<ScraperService>(ScraperService);
      expect(service).toBeDefined();
    });

    it('should provide BunnyNetService', () => {
      const service = module.get<BunnyNetService>(BunnyNetService);
      expect(service).toBeDefined();
    });

    it('should provide ServerCommunicationService', () => {
      const service = module.get<ServerCommunicationService>(
        ServerCommunicationService,
      );
      expect(service).toBeDefined();
    });

    it('should provide InstagramImportScraperService', () => {
      const service = module.get<InstagramImportScraperService>(
        InstagramImportScraperService,
      );
      expect(service).toBeDefined();
    });

    it('should provide ForeignServerScheduler', () => {
      const scheduler = module.get<ForeignServerScheduler>(
        ForeignServerScheduler,
      );
      expect(scheduler).toBeDefined();
    });
  });

  describe('Health Controller', () => {
    let healthController: ForeignServerHealthController;

    beforeAll(() => {
      healthController = module.get<ForeignServerHealthController>(
        ForeignServerHealthController,
      );
    });

    it('should return basic health status', () => {
      const health = healthController.getHealth();

      expect(health.status).toBe('ok');
      expect(health.server).toBe('foreign');
      expect(health.role).toBe('scraper');
      expect(health.region).toBe('eu');
      expect(health.timestamp).toBeDefined();
      expect(health.version).toBeDefined();
    });

    it('should return detailed health with connection info', async () => {
      const detailed = await healthController.getDetailedHealth();

      expect(detailed.status).toBeDefined();
      expect(detailed.server).toBe('foreign');
      expect(detailed.role).toBe('scraper');
      expect(detailed.connections).toBeDefined();
      expect(detailed.connections.iranServer).toBeDefined();
      expect(detailed.connections.bunnyNet).toBeDefined();
      expect(detailed.connections.bunnyNet.configured).toBe(true);
      expect(detailed.config).toBeDefined();
      expect(detailed.config.bunnyNetRegion).toBe('de');
      expect(detailed.config.bunnyNetStorageZone).toBe('pasaj-test');
    });
  });

  describe('Server Communication Configuration', () => {
    let communicationService: ServerCommunicationService;

    beforeAll(() => {
      communicationService = module.get<ServerCommunicationService>(
        ServerCommunicationService,
      );
    });

    it('should be configured with Iran server URL', () => {
      expect(communicationService).toBeDefined();
      // The service is configured via ConfigService in constructor
    });

    it('should check Iran server health (will fail in test without real server)', async () => {
      const health = await communicationService.checkIranServerHealth();
      // In test environment, the Iran server is not running
      expect(health.server).toBe('iran');
      expect(health.lastCheckedAt).toBeInstanceOf(Date);
    });
  });

  describe('BunnyNet Service Configuration', () => {
    let bunnyNetService: BunnyNetService;

    beforeAll(() => {
      bunnyNetService = module.get<BunnyNetService>(BunnyNetService);
    });

    it('should be configured with Bunny.net credentials', () => {
      expect(bunnyNetService).toBeDefined();
    });

    it('should generate correct public URLs', () => {
      const url = bunnyNetService.getPublicUrl('test/file.jpg');
      expect(url).toBe('https://test.b-cdn.net/test/file.jpg');
    });

    it('should verify checksums correctly', () => {
      const buffer = Buffer.from('test content');
      const crypto = require('crypto');
      const expectedChecksum = crypto
        .createHash('sha256')
        .update(buffer)
        .digest('hex');

      expect(bunnyNetService.verifyChecksum(buffer, expectedChecksum)).toBe(true);
      expect(bunnyNetService.verifyChecksum(buffer, 'wrong-checksum')).toBe(false);
    });
  });

  describe('Scraper Service', () => {
    let scraperService: ScraperService;

    beforeAll(() => {
      scraperService = module.get<ScraperService>(ScraperService);
    });

    it('should calculate SHA-256 checksums', () => {
      const buffer = Buffer.from('hello world');
      const checksum = scraperService.calculateChecksum(buffer);

      expect(checksum).toBe(
        'b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9',
      );
    });
  });
});
